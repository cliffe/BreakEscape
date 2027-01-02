// Object interaction system
import { INTERACTION_RANGE, INTERACTION_RANGE_SQ, INTERACTION_CHECK_INTERVAL, DOOR_INTERACTION_RANGE_SQ, overlayDepth, overheadLift } from '../utils/constants.js';
// IMPORTANT: version must match all other imports of rooms.js — mismatched ?v= strings
// create separate module instances with separate rooms objects, causing state to diverge.
import { rooms } from '../core/rooms.js';
import { facePlayerToward } from '../core/player.js';
import { handleUnlock } from './unlock-system.js';
import { handleDoorInteraction } from './doors.js';
import { collectFingerprint, handleBiometricScan } from './biometrics.js';
import { addToInventory, createItemIdentifier } from './inventory.js';
import * as inventoryModule from './inventory.js';
import { playUISound, playGameSound } from './ui-sounds.js';
import { applyActions } from './apply-actions.js';
// Namespace import: harnesses stub apply-actions.js with applyActions only, and the gated
// plant's helpers (sendGatedRemove and the two in-flight sets) are read tolerantly.
import * as applyActionsModule from './apply-actions.js';
import { resolveObjectField } from '../utils/conditional-text.js';
// A namespace import, so a test stub of conditional-text.js that lacks routeInfoOf still links (it then reads as no route info).
import * as conditionalText from '../utils/conditional-text.js';
const routeInfoOf = (data) => conditionalText.routeInfoOf?.(data) ?? '';
const routeInfoBinderOf = (data) => conditionalText.routeInfoBinderOf?.(data) ?? null;
import { requiresItemHint } from './requires-item-hint.js';
// Namespace import: test harnesses stub this module with requiresItemHint only, and a
// namespace import tolerates the missing requiresItemConditionRefusal there.
import * as requiresItemModule from './requires-item-hint.js';
import { hintToastMs } from '../utils/locked-hint.js';
import { plantRefusal } from './pc-policy.js';
import { isRemoteFlagLock, remoteFlagLockMessage } from '../utils/flag-lock.js';
import { npcReachDistSq } from './npc-reach.js';
import { shouldExamine, startExamine } from './examine.js';
// Namespace import: harnesses stub examine.js with the two above only.
import * as examineModule from './examine.js';
import { showPastTalkingToast } from './combat-input.js';
import { shouldConsumeOnInteract, useConsumable } from './consumables.js';
import { interactionLineClear } from './interaction-walls.js';
import { reachX, reachYSeated, directionAngle, pickInteractable, seatedNpcReachDistSq, npcTalkBlocked, talkWithoutConversation, npcOnlyBarks } from './interaction-reach.js';
import { refuseTalkIfClosed, talkClosedByScene } from './talk-closed.js';
import { displayDashes } from '../utils/display-dashes.js';
import { escapeHtml } from '../utils/escape-html.js';
import { firePendingRead, interactionWarningKey, recordWifiCardSeen } from '../utils/read-action.js';
import { hasMinigameStarter, startRegisteredMinigame } from './minigame-registry.js';
// The inventory click menu (feedback plan, section 5) decides with the same two tests as
// the chain's first two branches for a held item, imported from one place.
import { hasTriggerOnInteract, isDroppableInventoryItem, dropInventoryItem, inventoryMenuFor } from './inventory-menu.js';

export { inventoryMenuFor };

let gameRef = null;

export function setGameInstance(gameInstance) {
    gameRef = gameInstance;

    // Immediately destroy any proximity ghost when an item is collected,
    // regardless of whether the interaction check interval has fired yet.
    if (window.eventDispatcher) {
        window.eventDispatcher.on('item_removed_from_scene', ({ sprite }) => {
            if (sprite) removeProximityGhost(sprite);
        });

        // Listen for remote object unlocks (e.g., when archive decryption flag is submitted)
        window.eventDispatcher.on('object_remotely_unlocked', ({ objectId }) => {
            let found = false;
            Object.values(rooms).forEach(room => {
                // room.objects is a map keyed by objectId (rooms.js:1736 declares
                // it {}, rooms.js:437 fills it), not an array -- so the array
                // default here threw TypeError on every remote unlock and the
                // handler never reached the object. That is why a flag-submission
                // unlock silently did nothing.
                Object.values(room.objects || {}).forEach(obj => {
                    if (obj.scenarioData?.id === objectId || obj.objectId === objectId) {
                        obj.scenarioData.locked = false;
                        if (obj.lockOverlay) obj.lockOverlay.setVisible(false);
                        console.log('[RemoteUnlock] Object unlocked:', objectId);
                        found = true;
                    }
                });
            });
            if (!found) {
                console.warn('[RemoteUnlock] Object not found in loaded rooms:', objectId);
            }
        });

        // Bridge sudo_flag_submitted → global variable + global_variable_changed event.
        // The flag-station emit_event reward fires the raw event; without an Ink terminal, we must
        // set the global variable here so Ink conditions (e.g. phone debrief gate) still work.
        window.eventDispatcher.on('sudo_flag_submitted', () => {
            if (window.gameState?.globalVariables) {
                window.gameState.globalVariables.sudo_flag_submitted = true;
                window.eventDispatcher.emit('global_variable_changed:sudo_flag_submitted', {
                    name: 'sudo_flag_submitted', value: true
                });
            }
        });
    }
}

// The tint an object rests at once a highlight ends: its compromise mark's (set by
// systems/compromise-marks.js as sprite.compromiseTint), else a tint_objects colour (sprite.actionTint,
// systems/object-tints.js), or none
function restTint(obj) {
    if (obj.compromiseTint !== undefined && typeof obj.setTint === 'function') obj.setTint(obj.compromiseTint);
    else if (obj.actionTint !== undefined && typeof obj.setTint === 'function') obj.setTint(obj.actionTint);
    else obj.clearTint();
}

// A door's resting tint once its highlight ends: the door style's (sprite._restTint, set in
// doors.js / door-gates.js) or none. Untinted doors (every shipped mission) just clear, as before.
function restDoorTint(door) {
    if (door._restTint !== undefined && typeof door.setTint === 'function') door.setTint(door._restTint);
    else door.clearTint();
}

// Helper function to calculate interaction distance with direction-based offset
// Extends reach from the edge of the player sprite in the direction the player is facing
function getInteractionDistance(playerSprite, targetX, targetY) {
    const playerDirection = playerSprite.direction || 'down';
    const SPRITE_HALF_WIDTH = 32; // 64px sprite / 2
    const SPRITE_HALF_HEIGHT = 32; // 64px sprite / 2
    const SPRITE_QUARTER_WIDTH = 16; // 64px sprite / 4 (for right/left)
    const SPRITE_QUARTER_HEIGHT = 16; // 64px sprite / 4 (for down)
    
    // Calculate offset point based on player direction
    let offsetX = 0;
    let offsetY = 0;
    
    switch(playerDirection) {
        case 'up':
            offsetY = -SPRITE_HALF_HEIGHT;
            break;
        case 'down':
            offsetY = SPRITE_QUARTER_HEIGHT;
            break;
        case 'left':
            offsetX = -SPRITE_QUARTER_WIDTH;
            break;
        case 'right':
            offsetX = SPRITE_QUARTER_WIDTH;
            break;
        case 'up-left':
            offsetX = -SPRITE_HALF_WIDTH;
            offsetY = -SPRITE_HALF_HEIGHT;
            break;
        case 'up-right':
            offsetX = SPRITE_HALF_WIDTH;
            offsetY = -SPRITE_HALF_HEIGHT;
            break;
        case 'down-left':
            offsetX = -SPRITE_QUARTER_WIDTH;
            offsetY = SPRITE_QUARTER_HEIGHT;
            break;
        case 'down-right':
            offsetX = SPRITE_QUARTER_WIDTH;
            offsetY = SPRITE_QUARTER_HEIGHT;
            break;
    }
    
    // Measure from the offset point (edge of player sprite in facing direction)
    const measureX = playerSprite.x + offsetX;
    const measureY = playerSprite.y + offsetY;
    
    const dx = targetX - measureX;
    const dy = targetY - measureY;
    const offsetDistSq = dx * dx + dy * dy;

    // The offset exists to EXTEND reach in the facing direction. For a target
    // only a few px away it did the opposite: the measure point sails past the
    // target, so the distance grows as the player closes in, and an object the
    // player is practically standing on is refused. Worst case is the
    // up-diagonals, whose offset is 45px — approach from just below and a
    // target 8px away measures 38px, over the 32px limit.
    //
    // Taking the smaller of the offset and plain centre distances keeps the
    // extended reach while making the check monotonic (never refuses something
    // for being too close). This cannot widen what is reachable overall:
    // every caller — tryInteractWithNearest() and isObjectInInteractionRange()
    // on the click paths — already gates candidates on the plain centre
    // distance first, so this only stops the second check contradicting the
    // first. Same candidates, minus the silent refusals.
    const pdx = targetX - playerSprite.x;
    const pdy = targetY - playerSprite.y;
    const plainDistSq = pdx * pdx + pdy * pdy;

    return Math.min(offsetDistSq, plainDistSq); // squared, for performance
}

// Update NPC talk icon positions every frame (even when not checking interactions)
function updateNPCTalkIcons() {
    // Iterate through all rooms and update icon positions for visible icons
    Object.values(rooms).forEach(room => {
        if (room.npcSprites) {
            room.npcSprites.forEach(sprite => {
                const iconX = Math.round(sprite.x + 5);
                const iconY = Math.round(sprite.y - 38 - overheadLift(sprite)); // taller than 80px: icon rides the head

                if (sprite.interactionIndicator && sprite.interactionIndicator.visible) {
                    sprite.interactionIndicator.setPosition(iconX, iconY);
                }
            });
        }
    });
}

export function checkObjectInteractions() {
    // Update NPC talk icons every frame to follow moving NPCs
    updateNPCTalkIcons();
    
    // Skip if not enough time has passed since last check
    const currentTime = performance.now();
    if (this.lastInteractionCheck && 
        currentTime - this.lastInteractionCheck < INTERACTION_CHECK_INTERVAL) {
        return;
    }
    this.lastInteractionCheck = currentTime;

    const player = window.player;
    if (!player) {
        return; // Player not created yet
    }

    // We'll measure distance from the closest edge of the player sprite
    const px = player.x;
    const py = player.y;
    
    // Get viewport bounds for performance optimization
    const camera = gameRef ? gameRef.cameras.main : null;
    const margin = INTERACTION_RANGE * 2; // Larger margin to catch more objects
    const viewBounds = camera ? {
        left: camera.scrollX - margin,
        right: camera.scrollX + camera.width + margin,
        top: camera.scrollY - margin,
        bottom: camera.scrollY + camera.height + margin
    } : null;

    // Check ALL objects in ALL rooms, not just current room
    Object.entries(rooms).forEach(([roomId, room]) => {
        if (!room.objects) return;
        
        Object.values(room.objects).forEach(obj => {
            // Skip inactive objects (e.g. collected into inventory)
            if (!obj.active) {
                // Clean up any lingering ghost left from when the item was in range
                removeProximityGhost(obj);
                return;
            }
            
            // Skip non-interactable objects (only highlight scenario items)
            if (!obj.interactable) {
                // Clear highlight if object was previously highlighted
                if (obj.isHighlighted) {
                    obj.isHighlighted = false;
                    restTint(obj);
                    removeProximityGhost(obj);
                    // Clean up interaction sprite if exists
                    if (obj.interactionIndicator) {
                        obj.interactionIndicator.destroy();
                        delete obj.interactionIndicator;
                    }
                }
                return;
            }
            
            // Skip highlighting for objects marked with noInteractionHighlight (like swivel chairs)
            if (obj.noInteractionHighlight) {
                return;
            }
            
            // Skip objects outside viewport for performance (if viewport bounds available)
            if (viewBounds && (
                obj.x < viewBounds.left || 
                obj.x > viewBounds.right || 
                obj.y < viewBounds.top || 
                obj.y > viewBounds.bottom)) {
                // Clear highlight if object is outside viewport
                if (obj.isHighlighted) {
                    obj.isHighlighted = false;
                    restTint(obj);
                    removeProximityGhost(obj);
                    // Clean up interaction sprite if exists
                    if (obj.interactionIndicator) {
                        obj.interactionIndicator.destroy();
                        delete obj.interactionIndicator;
                    }
                }
                return;
            }

            // Use simple radial distance from player centre (matches visual highlight zone)
            const dx = reachX(obj, px) - px; // nearest part of a wide object (interaction-reach.js)
            const dy = reachYSeated(obj, player, window.seating?.currentSeat?.()) - py; // and of a tall wall-mounted one; a seated player reaches the desk PC they face
            const distanceSq = dx * dx + dy * dy;

            // In range and no wall between (interaction-walls.js)
            if (distanceSq <= INTERACTION_RANGE_SQ && interactionLineClear(player, obj)) {
                if (!obj.isHighlighted) {
                    obj.isHighlighted = true;
                    // Only apply tint if this is a sprite (has setTint method)
                    if (obj.setTint && typeof obj.setTint === 'function') {
                        obj.setTint(0x4da6ff);  // Blue tint for interactable objects
                    }
                    // Ghost at extreme depth so item silhouette shows through walls
                    addProximityGhost(obj);
                    // Add interaction indicator sprite
                    addInteractionIndicator(obj);
                }
            } else if (obj.isHighlighted) {
                obj.isHighlighted = false;
                // Only clear tint if this is a sprite
                if (obj.clearTint && typeof obj.clearTint === 'function') {
                    restTint(obj);
                }
                removeProximityGhost(obj);
                // Clean up interaction sprite if exists
                if (obj.interactionIndicator) {
                    obj.interactionIndicator.destroy();
                    delete obj.interactionIndicator;
                }
            }
        });
        
        // Also check door sprites
        if (room.doorSprites) {
            Object.values(room.doorSprites).forEach(door => {
                // Skip if door is destroyed, inactive, not a valid door sprite, or already open
                if (!door || door.scene === null || !door.active || !door.doorProperties || door.doorProperties.open || door.visualSuppressed) {
                    // Clear highlight if door was previously highlighted
                    if (door && door.isHighlighted) {
                        door.isHighlighted = false;
                        if (door.clearTint && typeof door.clearTint === 'function') {
                            restDoorTint(door);
                        }
                        // Clean up interaction sprite if exists
                        if (door.interactionIndicator) {
                            door.interactionIndicator.destroy();
                            delete door.interactionIndicator;
                        }
                    }
                    return;
                }
                
                // Skip doors outside viewport for performance (if viewport bounds available)
                if (viewBounds && (
                    door.x < viewBounds.left || 
                    door.x > viewBounds.right || 
                    door.y < viewBounds.top || 
                    door.y > viewBounds.bottom)) {
                    // Clear highlight if door is outside viewport
                    if (door.isHighlighted) {
                        door.isHighlighted = false;
                        restDoorTint(door);
                        // Clean up interaction sprite if exists
                        if (door.interactionIndicator) {
                            door.interactionIndicator.destroy();
                            delete door.interactionIndicator;
                        }
                    }
                    return;
                }

                // Use simple radial distance from player centre (matches visual highlight zone)
                const dx = door.x - px;
                const dy = door.y - py;
                const distanceSq = dx * dx + dy * dy;

                if (distanceSq <= DOOR_INTERACTION_RANGE_SQ) {
                    if (!door.isHighlighted) {
                        door.isHighlighted = true;
                        door.setTint(0x4da6ff);  // Blue tint for locked doors
                        // Add interaction indicator sprite for doors
                        addInteractionIndicator(door);
                    }
                } else if (door.isHighlighted) {
                    door.isHighlighted = false;
                    restDoorTint(door);
                    // Clean up interaction sprite if exists
                    if (door.interactionIndicator) {
                        door.interactionIndicator.destroy();
                        delete door.interactionIndicator;
                    }
                }
            });
        }

        // Also check NPC sprites
        if (room.npcSprites) {
            room.npcSprites.forEach(sprite => {
                // NPCs should always be interactable when present
                if (!sprite.active) {
                    // Clear highlight if sprite was previously highlighted
                    if (sprite.isHighlighted) {
                        sprite.isHighlighted = false;
                        sprite.clearTint();
                        // Clean up interaction sprite if exists
                        if (sprite.interactionIndicator) {
                            sprite.interactionIndicator.destroy();
                            delete sprite.interactionIndicator;
                        }
                    }
                    return;
                }
                
                // Skip NPCs outside viewport for performance (if viewport bounds available)
                if (viewBounds && (
                    sprite.x < viewBounds.left || 
                    sprite.x > viewBounds.right || 
                    sprite.y < viewBounds.top || 
                    sprite.y > viewBounds.bottom)) {
                    // Clear highlight if NPC is outside viewport
                    if (sprite.isHighlighted) {
                        sprite.isHighlighted = false;
                        sprite.clearTint();
                        // Clean up interaction sprite if exists
                        if (sprite.interactionIndicator) {
                            sprite.interactionIndicator.destroy();
                            delete sprite.interactionIndicator;
                        }
                    }
                    return;
                }

                // No talk icon over a person a talk is refused for: a hostile one (a tap shows the toast) or one walking out
                // (npcTalkBlocked). The highlight stays; only the icon is held back, so the icon shows exactly when
                // tryInteractWithNPC would open a talk.
                const blocked = npcTalkBlocked(sprite);

                // Use simple radial distance from player centre (matches visual highlight zone)
                // (static-sprite NPCs also measure to their collision body, npc-reach.js)
                const npcDx = sprite.x - px;
                const npcDy = sprite.y - py;
                const distanceSq = seatedNpcReachDistSq(player, sprite, npcReachDistSq(player, sprite, npcDx * npcDx + npcDy * npcDy));

                if (distanceSq <= INTERACTION_RANGE_SQ && sprite.visible && interactionLineClear(player, sprite)) {
                    if (!sprite.isHighlighted) {
                        sprite.isHighlighted = true;
                        // Add talk icon indicator for NPC (created on first highlight)
                        if (!sprite.interactionIndicator) {
                            addInteractionIndicator(sprite);
                        }
                        // Show the talk icon only if a talk would open (not hostile, not walking out)
                        if (sprite.interactionIndicator && !blocked) {
                            sprite.interactionIndicator.setVisible(true);
                            sprite.talkIconVisible = true;
                        } else if (sprite.interactionIndicator && blocked) {
                            sprite.interactionIndicator.setVisible(false);
                            sprite.talkIconVisible = false;
                        }
                    } else if (sprite.interactionIndicator && !sprite.talkIconVisible && !blocked) {
                        // Update position of talk icon to stay pixel-perfect on NPC
                        const iconX = Math.round(sprite.x + 5);
                        const iconY = Math.round(sprite.y - 38 - overheadLift(sprite)); // taller than 80px: icon rides the head
                        sprite.interactionIndicator.setPosition(iconX, iconY);
                        sprite.interactionIndicator.setVisible(true);
                        sprite.talkIconVisible = true;
                    } else if (blocked && sprite.interactionIndicator && sprite.talkIconVisible) {
                        // Hide the icon if a talk became refused (hostile or walking out)
                        sprite.interactionIndicator.setVisible(false);
                        sprite.talkIconVisible = false;
                    }
                } else if (sprite.isHighlighted || !sprite.visible) {
                    sprite.isHighlighted = false;
                    sprite.clearTint();
                    // Hide talk icon when out of range or NPC becomes invisible
                    if (sprite.interactionIndicator) {
                        sprite.interactionIndicator.setVisible(false);
                        sprite.talkIconVisible = false;
                    }
                } else if (sprite.interactionIndicator && sprite.talkIconVisible) {
                    // Update position every frame when icon is visible (smooth following)
                    const iconX = Math.round(sprite.x + 5);
                    const iconY = Math.round(sprite.y - 38 - overheadLift(sprite)); // taller than 80px: icon rides the head
                    sprite.interactionIndicator.setPosition(iconX, iconY);
                }
            });
        }
    });
}

function getInteractionSpriteKey(obj) {
    // Determine which sprite to show based on the object's interaction type
    
    // Check for NPCs first
    if (obj._isNPC) {
        return 'interact'; // Use generic interact sprite for NPCs
    }
    
    // Check for doors (they may not have scenarioData)
    if (obj.doorProperties) {
        if (obj.doorProperties.locked) {
            // Check door lock type
            const lockType = obj.doorProperties.lockType;
            // Nothing the player holds opens a story door, so no lock picture
            if (lockType === 'story') return null;
            if (lockType === 'password') return 'password';
            if (lockType === 'pin') return 'pin';
            if (lockType === 'backup_recovery') return 'password';
            if (lockType === 'biometric') return 'fingerprint';
            if (lockType === 'rfid') return 'nfc-waves';
            return 'keyway'; // Default to keyway for key locks or unknown types
        }
        return null; // Unlocked doors don't need overlay
    }
    
    if (!obj || !obj.scenarioData) {
        return null;
    }
    
    const data = obj.scenarioData;
    
    // Check for locked containers and items
    if (data.locked === true) {
        // Check specific lock type
        const lockType = data.lockType;
        if (lockType === 'password') return 'password';
        if (lockType === 'pin') return 'pin';
        if (lockType === 'backup_recovery') return 'password';
        if (lockType === 'biometric') return 'fingerprint';
        if (lockType === 'rfid') return 'nfc-waves';
        if (lockType === 'flag') return 'password';
        // Default to keyway for key locks or unknown types
        return 'keyway';
    }
    
    // Unlocked containers don't need an overlay
    // (they'll be opened via the container minigame when interacted with)
    if (data.contents) {
        return null; // No overlay for unlocked containers
    }
    
    // Check for fingerprint collection
    if (data.hasFingerprint === true) {
        return 'fingerprint';
    }
    
    return null;
}

// Creates a ghost copy of a static object's sprite at depth 9000, tinted blue at
// 20% alpha, so it bleeds through walls/tables to hint the player of a nearby item.
function addProximityGhost(obj) {
    if (!obj.scene || !obj.scene.add) return;
    if (obj.proximityGhost) return; // Already exists
    if (obj._isNPC) return;         // NPCs use the talk-icon system instead
    if (obj.doorProperties) return; // Doors are always visible; their lock icon is the interactionIndicator

    try {
        const textureKey = obj.texture && obj.texture.key;
        const frameName  = obj.frame  && obj.frame.name  !== undefined ? obj.frame.name  : undefined;

        if (!textureKey || textureKey === '__MISSING') return;

        const ghost = obj.scene.add.image(obj.x, obj.y, textureKey, frameName);
        ghost.setOrigin(obj.originX !== undefined ? obj.originX : 0.5,
                        obj.originY !== undefined ? obj.originY : 0.5);
        ghost.setScale(obj.scaleX, obj.scaleY);
        ghost.setAngle(obj.angle || 0);
        ghost.setDepth(9000);      // Above all world geometry (walls, tables, etc.)
        ghost.setTint(0x4da6ff);   // Full-saturation blue tint
        ghost.setAlpha(0.2);       // 20% - shape is visible, reads as a glow not a copy

        obj.scene.tweens.add({
            targets:  ghost,
            alpha:    { from: 0.15, to: 0.3 },
            duration: 800,
            yoyo:     true,
            repeat:   -1,
            ease:     'Sine.easeInOut'
        });

        obj.proximityGhost = ghost;

        // Self-cleaning: patch setVisible so the ghost is destroyed the instant
        // the sprite is hidden (collection, any code path, async or not).
        // We store the original so removeProximityGhost can restore it.
        if (obj.setVisible && !obj._preGhostSetVisible) {
            obj._preGhostSetVisible = obj.setVisible.bind(obj);
            obj.setVisible = function(visible) {
                obj._preGhostSetVisible(visible);
                if (!visible) removeProximityGhost(obj);
            };
        }
    } catch (error) {
        console.warn('Failed to add proximity ghost:', error);
    }
}

function removeProximityGhost(obj) {
    if (obj.proximityGhost) {
        obj.proximityGhost.destroy();
        delete obj.proximityGhost;
    }
    // Restore the original setVisible so the patch doesn't linger
    if (obj._preGhostSetVisible) {
        obj.setVisible = obj._preGhostSetVisible;
        delete obj._preGhostSetVisible;
    }
}

// Ends a highlight at once, for an object that is leaving rooms[*].objects (an NPC picks it up),
// where the per-frame loop in checkObjectInteractions can no longer reach it: ghost, tint, flag,
// the setVisible patch and the interaction indicator all go.
export function clearHighlight(obj) {
    if (!obj) return;
    removeProximityGhost(obj);   // also restores the setVisible the ghost patched
    if (obj.isHighlighted) {
        obj.isHighlighted = false;
        if (obj.clearTint && typeof obj.clearTint === 'function') restTint(obj);
    }
    if (obj.interactionIndicator) {
        try { obj.interactionIndicator.destroy(); } catch (e) { /* already gone */ }
        delete obj.interactionIndicator;
    }
}

function addInteractionIndicator(obj) {
    // Only add indicator if we have a game instance and the object has a scene
    if (!gameRef || !obj.scene || !obj.scene.add) {
        return;
    }
    
    // NPCs get the talk icon above their heads with pixel-perfect positioning
    if (obj._isNPC) {
        try {
            // Talk icon positioned above NPC with pixel-perfect coordinates
            const talkIconX = Math.round(obj.x + 5); // Centered above
            const talkIconY = Math.round(obj.y - 38 - overheadLift(obj)); // 32 pixels above
            
            const indicator = obj.scene.add.image(talkIconX, talkIconY, 'talk');
            indicator.setDepth(overlayDepth(obj.depth + 1));
            indicator.setVisible(false); // Hidden until player is in range
            
            // Store reference for cleanup and visibility management
            obj.interactionIndicator = indicator;
            obj.talkIconVisible = false;
        } catch (error) {
            console.warn('Failed to add talk icon for NPC:', error);
        }
        return;
    }
    
    // Non-NPC objects use the standard interaction indicator sprite
    const spriteKey = getInteractionSpriteKey(obj);
    if (!spriteKey) return;
    
    // Create indicator sprite centered over the object
    try {
        // Get the center of the parent sprite, accounting for its origin
        const center = obj.getCenter();
        
        // Position indicator above the object (accounting for parent's display height)
        const indicatorX = center.x;
        const indicatorY = center.y; // Position above with 10px offset
        
        const indicator = obj.scene.add.image(indicatorX, indicatorY, spriteKey);
        indicator.setDepth(overlayDepth(999)); // High depth to appear on top
        indicator.setOrigin(0.5, 0.5); // Center the sprite
        // indicator.setScale(0.5); // Scale down to be less intrusive
        
        // Add pulsing animation
        obj.scene.tweens.add({
            targets: indicator,
            alpha: { from: 1, to: 0.5 },
            duration: 800,
            yoyo: true,
            repeat: -1
        });
        
        // Store reference for cleanup
        obj.interactionIndicator = indicator;
    } catch (error) {
        console.warn('Failed to add interaction indicator:', error);
    }
}

// SE social-engineering lockout (00 §8, S10). window.socialInfluence exists only
// for a scenario with social.characters, so shipped missions (m01–m08) never enter
// these branches and behave exactly as before. Returns true (and shows a one-line
// refusal) when `id` is a social character locked out on `channel`; a due lockout
// lifts on the way, opening the channel. `id` is a character id or a channel NPC id.
function socialChannelLocked(id, channel) {
    const svc = window.socialInfluence;
    if (!svc || typeof svc.isLockedOut !== 'function' || !svc.isLockedOut(id, channel)) return false;
    const name = svc.getCharacterConfig?.(id)?.displayName || '';
    // Say why and roughly how long: the lockout follows a flagged/reported attempt
    // (00 §8), so without a reason the toast just reads as a dead end (F6-F10).
    const act = channel === 'email' ? 'read your mail' : 'talk to you';
    const who = name || 'That contact';
    // The wait is the lockout's own remaining time (lab R16 T8; Dev's is two minutes), rounded up.
    const left = svc.getLockoutState?.(id)?.remainingMs;
    const wait = Number.isFinite(left) && left > 0
        ? (left > 60000 ? `about ${Math.ceil(left / 60000)} more minutes` : 'a minute or less')
        : 'a couple of minutes';
    const text = `${who} flagged the last attempt and won't ${act} for now. Wait ${wait}, then try again more carefully.`;
    (window.gameAlert || window.showNotification)?.(text, 'warning', '', 3500);
    return true;
}

// SE pretext call (06 N5, 00 S10): a desk phone or an NPC carrying a callId opens
// pretext-prep rather than plain dialogue. The lockout is checked first, so a
// locked-out student is refused before the pretext card opens. The callId names a
// social.pretextNpcs entry; its `character` names the social.characters entry whose
// channel record (channels.phone for a phone, channels.person for an NPC) is opened.
function grantsHeld(grants, globals) {
    if (!grants || typeof grants !== 'object') return false;
    const intel = Array.isArray(grants.intel) ? grants.intel : [];
    const setGlobal = grants.setGlobal && typeof grants.setGlobal === 'object' ? grants.setGlobal : {};
    if (!intel.length && !Object.keys(setGlobal).length) return false;
    const intelOk = intel.every(id => globals[`se_intel_${id}`] === true);
    const globalsOk = Object.entries(setGlobal).every(([name, value]) => globals[name] === value);
    return intelOk && globalsOk;
}

function everyAskHeld(call, globals) {
    const asks = call?.asks;
    if (!asks || typeof asks !== 'object') return false;
    const list = Object.values(asks);
    if (!list.length) return false;
    return list.every(ask => grantsHeld(ask?.grants, globals));
}

function startPretextCall(callId, { npcId = null, channel, app = null } = {}) {
    const svc = window.socialInfluence;
    const calls = window.gameScenario?.social?.pretextNpcs;
    const call = Array.isArray(calls) ? calls.find(c => c && c.callId === callId) : null;
    if (!svc || !call) {
        console.warn('[interactions] pretext call has no social service or no pretextNpcs entry:', callId);
        return;
    }
    const characterId = call.character;
    if (socialChannelLocked(characterId, channel)) return; // refuse before pretext-prep opens
    const globals = window.gameState?.globalVariables || {};
    if (everyAskHeld(call, globals)) {
        const name = svc.getCharacterConfig?.(characterId)?.displayName || '';
        // A short, titled line so the student who rings back (the debrief warns that a
        // call-back is what defeats the attack) gets a clear answer rather than silence
        // (lab R1 F6). Calling again would only risk the line for facts already held.
        const text = name
            ? `You already have what ${name} can tell you. Ringing back would only put them on guard.`
            : 'You already have what they can tell you. Ringing back would only raise suspicion.';
        (window.gameAlert || window.showNotification)?.(text, 'info', 'Desk Phone', 3000);
        return;
    }
    const recordNpcId = npcId || svc.getCharacterConfig?.(characterId)?.channels?.[channel] || null;
    // A fresh call starts a clean transcript: the previous (completed) call's lines are
    // cleared so the second call does not append under the first (R2 F6-F10). A mid-call
    // reload keeps its open session, so its transcript is left to be restored. Gated to
    // pretext calls, so shipped missions' chat history is never touched.
    const savedState = globals[`pretext_${callId}_state`];
    const resuming = savedState && typeof savedState === 'object' && savedState.open === true && savedState.callId === callId;
    if (!resuming && recordNpcId && typeof window.npcManager?.clearConversationHistory === 'function') {
        try { window.npcManager.clearConversationHistory(recordNpcId); } catch (e) { /* no history to clear */ }
    }
    // The starter (minigame-starters.js) sets requiresKeyboardInput before
    // startMinigame reads params. P4-D's phone and NPC checks below are the
    // only callId checks.
    if (typeof window.startPretextPrepMinigame !== 'function') {
        console.warn('[interactions] pretext-prep starter unavailable for call:', callId);
        return;
    }
    // The opening device's app frame (a DM list or a desk phone with an `app` block)
    // is carried into the judged phone chat; phone-chat cannot recover it at runtime.
    window.startPretextPrepMinigame({ callId, character: characterId, npcId: recordNpcId, app });
}

// A judged contact inside a phone-chat list (a DM gatekeeper) reaches the pretext card from there
if (typeof window !== 'undefined') window.startPretextCall = startPretextCall;

// interactionWarning: an author-defined "are you sure?" that any scenario object may
// carry. It is shown BEFORE the object's normal interaction.
//
//   "interactionWarning": {
//     "text": "...",            // author text, rendered as plain text (never HTML)
//     "proceedLabel": "...",    // confirm button caption (default "Proceed")
//     "declineLabel": "...",    // cancel button caption (default "Cancel")
//     "onProceed": [actions],   // run on Proceed, then the normal interaction runs
//     "onDecline": [actions],   // run on Decline; the normal interaction is blocked
//     "once": true|false        // default true
//   }
//
// Flow: Decline runs onDecline and stops. Proceed runs onProceed, then the object's
// normal interaction (e.g. opening the readable note).
//
// "Already answered" rule (persisted, survives reload): Proceed is ALWAYS permanent —
// once the player proceeds the warning never shows again (so onProceed's add_capture /
// set_global never double-fire, and the note just opens on later visits). A Decline is
// recorded only when `once` is truthy (the default); with `once: false` a Decline is NOT
// recorded, so the warning shows again next time the player interacts — a "you can still
// change your mind" object. The flag is a global, `iw_<id>_answered`, kept with the rest
// of globalVariables and restored on reload (the same mechanism as re-entry guards like
// briefing_played); no state-sync closed-key set is involved.
function interactionWarningAnswered(sprite) {
    const g = window.gameState?.globalVariables;
    return !!(g && g[interactionWarningKey(sprite)]);
}

function recordInteractionWarningAnswered(sprite) {
    const key = interactionWarningKey(sprite);
    if (!window.gameState) window.gameState = {};
    if (!window.gameState.globalVariables) window.gameState.globalVariables = {};
    window.gameState.globalVariables[key] = true;
    // Let NPC ink see the change and push it to the server, as other one-shot guards do.
    try { window.npcConversationStateManager?.broadcastGlobalVariableChange?.(key, true, null); } catch (e) { /* best effort */ }
    try { window.stateSync?.sync?.(); } catch (e) { /* best effort */ }
}

// Returns true when the warning intercepted this interaction (the caller must then return
// without running the object's normal interaction). Returns false to let it run.
export function maybeInteractionWarning(sprite) {
    const w = sprite?.scenarioData?.interactionWarning;
    if (!w || typeof w !== 'object') return false;
    // Already answered (persisted): the warning is spent — let the normal interaction run.
    if (interactionWarningAnswered(sprite)) return false;
    // Busy-guard (commit 1dd843566): never open over a chat or minigame the player is in.
    // Drop the interaction rather than barge over the open minigame and steal its input.
    if (window.MinigameFramework?.currentMinigame) return true;
    // A confirm is already open (this warning, asked again): never stack a second copy.
    if (window.gameConfirmOpen?.()) return true;
    if (!window.gameConfirm) return false; // no dialog available: don't block the object

    const text = typeof w.text === 'string' ? w.text : '';
    const proceedLabel = typeof w.proceedLabel === 'string' && w.proceedLabel ? w.proceedLabel : 'Proceed';
    const declineLabel = typeof w.declineLabel === 'string' && w.declineLabel ? w.declineLabel : 'Cancel';
    const once = w.once !== false; // default true

    window.gameConfirm(text, proceedLabel, declineLabel).then(proceed => {
        if (proceed) {
            recordInteractionWarningAnswered(sprite); // Proceed is always permanent
            if (Array.isArray(w.onProceed)) applyActions(w.onProceed, { source: 'interaction_warning' });
            // Re-run the normal interaction; the gate is now skipped (answered).
            handleObjectInteraction(sprite);
        } else {
            if (once) recordInteractionWarningAnswered(sprite); // Decline recorded only when once is truthy
            if (Array.isArray(w.onDecline)) applyActions(w.onDecline, { source: 'interaction_warning' });
            // Handed over from an open container: it comes back
            sprite.onOpenSettled?.();
        }
    });
    return true;
}

/**
 * The observations and text an interaction shows for an object, after their
 * variants. handleObjectInteraction resolves them here before its display
 * branches, and examineHeldItem uses the same function, so "Examine" in the
 * inventory menu shows what a click on the item showed before the menu existed.
 */
export function examineTextFor(sprite, { inHand = false } = {}) {
    const data = sprite?.scenarioData || {};
    // A note picked up from a route object keeps its routeHeld flag in the world, but in the tray the held line never shows
    // (routeHeld: false switches it off); the note's own observations do
    if (inHand) {
        const { routeFacts, ...rest } = data;
        rest.routeHeld = false;
        return {
            observations: resolveObjectField(rest, 'observations', sprite?.observations || null),
            text: resolveObjectField(rest, 'text', null)
        };
    }
    return {
        observations: resolveObjectField(data, 'observations', sprite?.observations || null),
        text: resolveObjectField(data, 'text', null)
    };
}

/**
 * The in-modal layout shared by readDisplay and observationDisplay "gameDisplay":
 * the observation in <em>, a blank line, then the text. The name is the modal title,
 * so it is not repeated. Dash display, then the shared escape (gameDisplay's html mode
 * inserts the result as given). Returns { body, title } for window.gameDisplay(body, title, { html: true }).
 */
function gameDisplayParts(data, sprite, observations, text) {
    const esc = (s) => escapeHtml(displayDashes(String(s)));
    const title = esc(data.name || sprite?.name || '');
    // An observation identical to the text is one piece: shown once, as the text (sameToastText).
    if (text && sameToastText(observations, text)) observations = null;
    const body = (observations ? `<em>${esc(observations)}</em>` : '') +
        (observations && text ? '\n\n' : '') + (text ? esc(text) : '');
    return { body: body || title, title };
}

/** gameDisplay's options for an observation: html mode, plus the paper class for written things. */
function observationDisplayOptions(data, sprite) {
    const className = examineModule.observationNoticeClass?.(data, sprite);
    return className ? { html: true, className } : { html: true };
}

/**
 * Readable room text that would not survive the 5 s toast. The toast is 600 px wide with
 * 20 px GNF (about 50 characters a line, notifications.css) and a phone's compact HUD clamps
 * a message to 2 lines (3 for warnings), so past about two lines of text, or more than three
 * newline-separated lines, it is clipped or gone before it can be read. Such text opens in
 * the gameDisplay modal (same layout as readDisplay "gameDisplay") instead. Measured on the
 * observation plus the text, the two things the toast prints. "readDisplay": "toast" opts out.
 */
const LONG_TOAST_TEXT_CHARS = 120;
const LONG_TOAST_TEXT_LINES = 3;
// An observation identical to the text is one piece: counted and shown once.
// Keep in sync with utils/same-toast-text.js (a test compares the two bodies).
function sameToastText(observations, text) {
    return String(observations || '').trim() === String(text || '').trim();
}
function toastObs(observations, text) {
    return sameToastText(observations, text) ? null : observations;
}
function isLongToastText(observations, text) {
    const all = [observations, text].filter(Boolean).join('\n');
    return all.length > LONG_TOAST_TEXT_CHARS || all.split('\n').length > LONG_TOAST_TEXT_LINES;
}

/**
 * "Examine" in the inventory click menu (inventory-menu.js): the examine view
 * of a held item, with the chain's own text. Without the examine scene (it is
 * always registered in the game) the observation is shown as the chain's last
 * step shows it. Returns true when something was shown.
 */
export function examineHeldItem(sprite) {
    if (!sprite?.scenarioData) return false;
    const { observations, text } = examineTextFor(sprite, { inHand: true });
    if (startExamine(sprite, { observations, text })) return true;
    const data = sprite.scenarioData;
    const name = data.name || sprite.name || '';
    const message = observations || name;
    if (data.observationDisplay === 'gameDisplay' && window.gameDisplay) {
        const { body, title } = gameDisplayParts(data, sprite, observations, null);
        window.gameDisplay(body, title, observationDisplayOptions(data, sprite));
    } else {
        window.gameAlert?.(message, 'info', data.name, 5000);
    }
    return true;
}

/**
 * Open the rogue-ap console for a device sprite (a placed console object, or the overlay
 * plant-hiding.js draws on a plant). Shared so the hosting tap does not go back through
 * handleObjectInteraction, which would emit object_interacted a second time.
 */
export function openWifiTwin(sprite, options) {
    return startRegisteredMinigame('rogue-ap', sprite, options);
}
if (typeof window !== 'undefined') window.openWifiTwin = openWifiTwin;

/**
 * Open the log panel of an unlocked ops_log_terminal. Shared with unlock-system.js, which calls it
 * after a badge swipe (or any other unlock) so the swipe and the open are one tap, not two; going
 * back through handleObjectInteraction would emit object_interacted a second time.
 */
export function openOpsLogTerminal(sprite) {
    if (!window.MinigameFramework) return false;
    if (!window.MinigameFramework.mainGameScene)
        window.MinigameFramework.init(window.game);
    window.MinigameFramework.startMinigame('ops-log', null, {
        title: sprite.scenarioData?.name || 'Log terminal',
        routeInfo: routeInfoOf(sprite.scenarioData),
        routeInfoBind: routeInfoBinderOf(sprite.scenarioData),
        sprite
    });
    return true;
}
if (typeof window !== 'undefined') window.openOpsLogTerminal = openOpsLogTerminal;

// The sprite whose click started the scripted call now starting or open, and that call's record
let callOpenedBy = null;

/**
 * True for a locked clue object (the server marks topic clues' objectTexts objects `clueText: true`) whose
 * triggerOnInteract grants one of its own route facts: its lock must run first. Every other route object keeps the
 * documented rule, its actions fire on the tap (review R2, major 2). Exported for tests.
 */
export function lockedRouteGrant(data) {
    return !!data && data.clueText === true && data.locked === true && grantsOwnRouteFact(data);
}

/**
 * True for an object that opts in with `lockFirst: true` and is still behind a password lock: its triggerOnInteract
 * waits for the unlock. Without the flag a locked object's actions fire on the tap. Exported for tests.
 */
export function lockedPasswordTrigger(data) {
    return !!data && data.lockFirst === true && data.locked === true && data.lockType === 'password';
}

/**
 * True when the object's triggerOnInteract grants one of its own route facts. Two forms: as authored (a grant_fact
 * whose fact is in routeFacts) and as the page receives it in a deduction case (the server deletes routeFacts, marks
 * the object `routeObject: true` and ships the grant as { type: grant_fact, route: n }). Exported for tests.
 */
export function grantsOwnRouteFact(data) {
    if (!data || !Array.isArray(data.triggerOnInteract)) return false;
    const route = Array.isArray(data.routeFacts) ? data.routeFacts : [];
    return data.triggerOnInteract.some((a) => a && a.type === 'grant_fact'
        && (route.includes(a.fact) || (data.routeObject === true && !a.fact && typeof a.route === 'number')));
}

/**
 * A clue note or text file (`clueText: true`) that grants its own route fact (objectTexts on a readable object): the tap sends
 * the grant and then opens the object's normal reader, so the player reads the dealt words and gets the clue. Any
 * other triggerOnInteract object keeps the documented rule (the actions replace the normal tap). Exported for tests.
 */
export function readsAfterRouteGrant(data) {
    if (!data || data.clueText !== true || !grantsOwnRouteFact(data)) return false;
    if (data.type === 'text_file') return !!resolveObjectField(data, 'text', null);
    return data.readable === true && !!resolveObjectField(data, 'text', null);
}

// A lock screen this tap opened that closes without an unlock (the player shuts the PIN pad, another panel takes
// over) drops the follow-on tap, so a later unlock from elsewhere (an NPC, a remote unlock) cannot run the object's
// tap with the player far away (review R3, minor 3). A success close leaves it for unlockTarget; a lock screen
// handing over to a child (key selection to pick) sends no minigame_ended. Returns the listener's remover, which the
// follow-on calls when unlockTarget runs it: a lock that opens with no screen sends no minigame_ended either.
function dropAfterUnlockTapOnCancel(sprite, after) {
    const d = window.eventDispatcher;
    if (typeof d?.on !== 'function') return;
    const onEnded = (detail) => {
        d.off?.('minigame_ended', onEnded);
        if (detail?.success === true || sprite._afterUnlockTap !== after) return;
        if (sprite.scenarioData?.locked !== false) sprite._afterUnlockTap = null;
    };
    d.on('minigame_ended', onEnded);
    return () => d.off?.('minigame_ended', onEnded);
}

/**
 * The rest of a clue object's tap once its lock has opened: waits for the lock's screen (a PIN pad, a key picker) to
 * close, then taps again, so the clue is read without a second tap. Gives up after a few seconds or if it is still
 * locked. Exported for tests.
 */
export function tapWhenFree(sprite, tries = 40) {
    if (sprite?.scenarioData?.locked !== false || sprite.destroyed) return;
    if (window.MinigameFramework?.currentMinigame) {
        if (tries > 0) setTimeout(() => tapWhenFree(sprite, tries - 1), 150);
        return;
    }
    // The second half of a tap already chosen: no menu and no hiding question this time
    const bypass = sprite._beActionMenuBypass;
    sprite._beActionMenuBypass = true;
    try { handleObjectInteraction(sprite); } finally { sprite._beActionMenuBypass = bypass; }
}

// Review R1 M3: the wifiCardsSeen record lives in utils/read-action.js (the console's shell runs it too).
export { recordWifiCardSeen };

// Review R1 m4: the saved ids come back into gameState on load, so the next card read does not
// send each saved id as removed (null) beside the new one.
export function restoreWifiCardsSeen(saved) {
    if (!Array.isArray(saved) || !window.gameState) return;
    for (const id of saved) {
        if (typeof id === 'string' && id) (window.gameState.wifiCardsSeen ||= {})[id] = true;
    }
}

// Talks waiting on firstEntry.meet(): the shared request -> the person tapped last
const meetWaits = new Map();

// Still there to talk to once the server has answered: in reach, nothing else open, the player on their feet
function canStillTalk(sprite) {
    const player = window.player;
    if (!player || sprite.active === false || sprite.visible === false) return false;
    if (window.MinigameFramework?.currentMinigame || window.gameConfirmOpen?.()) return false;
    if (window.npcManager?.scriptedConversationActive?.() === true) return false;
    if (window.playerHealth?.isKO?.() || window.playerIsKnockedOut?.() || window.breakEscapeRespawning === true) return false;
    // Either measure that lets a talk start: a click's (no facing offset) or tryInteractWithNPC's
    if (isObjectInInteractionRange(sprite, undefined, undefined, { chosen: true })) return true;
    const distSq = seatedNpcReachDistSq(player, sprite,
        npcReachDistSq(player, sprite, getInteractionDistance(player, sprite.x, sprite.y)), { chosen: true });
    return distSq <= INTERACTION_RANGE_SQ && interactionLineClear(player, sprite);
}

// Would a tap on this person open a talk, not a refusal or a bark? Says nothing itself: the checks
// further down in handleObjectInteraction do that
function tapWouldTalk(npcId) {
    const svc = window.socialInfluence;
    if (talkClosedByScene() || svc?.isLockedOut?.(npcId, 'person')) return false;
    const npc = window.npcManager?.getNPC?.(npcId);
    if (!npc || npcOnlyBarks(npc)) return false;
    if (!npc.callId) return true;
    // A pretext call (startPretextCall) has refusals of its own
    const call = window.gameScenario?.social?.pretextNpcs?.find?.(c => c?.callId === npc.callId);
    return !!call && !svc?.isLockedOut?.(call.character, 'person') &&
        !everyAskHeld(call, window.gameState?.globalVariables || {});
}

// Somebody from an area not yet opened (room-wake.js needsMeet): have the server meet them, then talk
function meetThenTalk(sprite) {
    const request = window.firstEntry.meet(sprite.npcId);
    const waiting = meetWaits.has(request);
    meetWaits.set(request, sprite);
    if (waiting) return;
    request.then((result) => {
        const target = meetWaits.get(request);
        meetWaits.delete(request);
        if (result === 'failed') {
            window.gameAlert?.("Couldn't reach them just now. Try again.", 'error', 'Talk', 3000);
            return;
        }
        if (!canStillTalk(target)) return;
        target._beMet = true;
        try { handleObjectInteraction(target); } finally { target._beMet = false; }
    });
}

export function handleObjectInteraction(sprite) {
    console.log('OBJECT INTERACTION', {
        name: sprite.name,
        id: sprite.objectId,
        scenarioData: sprite.scenarioData
    });

    if (!sprite) {
        console.warn('Invalid sprite');
        return;
    }

    // Room preload S3b: nothing in a room is usable until the server has confirmed the player's entry (room-wake.js; never true with preload off)
    if (window.firstEntry?.blocksSprite?.(sprite)) return;

    // Before anything else happens, so nothing happens twice when the talk opens after the answer
    if (sprite._isNPC && sprite.npcId && !sprite._beMet && window.firstEntry?.needsMeet?.(sprite.npcId) &&
        !window.npcHostileSystem?.isNPCHostile?.(sprite.npcId) && !window.npcHostileSystem?.isNPCKO?.(sprite.npcId) &&
        !window.npcBehaviorManager?.isWalkingOut?.(sprite.npcId) && tapWouldTalk(sprite.npcId)) {
        meetThenTalk(sprite);
        return;
    }

    // A high object (high-objects.js): from the floor, one line and nothing else (no event, no pose)
    if (window.highObjects?.gate?.(sprite)) return;

    // A knocked-out member's search spot (body-search.js; only exists with accusation.searchBody)
    if (sprite.scenarioData?.type === 'body_search') { window.bodySearch?.tap?.(sprite); return; }

    // the info label latches off the object a minigame opens from (ui/info-label.js)
    window.noteInteractionSource?.(sprite);

    // interactionWarning gate: show the author's "are you sure?" before anything else,
    // including the object_interacted event below. Returns true when it has taken over
    // this interaction (warning shown, or dropped because the player is busy).
    if (maybeInteractionWarning(sprite)) return;

    // A mapping on object_interacted (below) may start a scripted call (the duty handset's call from Ghost).
    // The call opens after a short start delay and waits behind any minigame open by then, so
    // an examine view or observation toast raised below would hold it back. callStartedByClick
    // lets the final observation step stand aside for it.
    const callWasStarting = window.npcManager?.scriptedConversationActive?.() === true;
    // A second tap on the object whose click started that very call (a double tap in the 500 ms start
    // delay) is the same tap again. Emitting again queued a second copy of the call, which reopened
    // by itself when the first closed, and its examine view (callStartedByClick is false then) opened
    // in front of the call, which then waited behind it. m10 server_hall release console.
    // Checked before the use pose, so the swallowed tap doesn't replace the phone-lead pose either.
    if (callWasStarting && callOpenedBy && callOpenedBy.sprite === sprite && callOpenedBy.call === window.npcManager._scriptedCall) return;
    callOpenedBy = null;

    // A short use pose facing the object when the player's atlas has one (systems/player-poses.js);
    // cosmetic, the interaction goes on at once
    // (not for undressed decor with no text and no action, flagged inertDecor by rooms.js: clicking it does nothing, so nothing is acted out)
    try { if (!sprite.inertDecor || sprite.interactable === true || sprite._dispenser) window.playerPoses?.use?.(sprite); } catch (e) { /* cosmetic */ }

    // Emit object interaction event (for NPCs to react)
    const callsTakenBefore = window.npcManager?._scriptedCallTaken || 0;
    if (window.eventDispatcher && sprite.scenarioData) {
        window.eventDispatcher.emit('object_interacted', {
            objectType: sprite.scenarioData.type,
            objectName: sprite.scenarioData.name,
            objectId: sprite.scenarioData.id || sprite.objectId || null,
            roomId: window.currentPlayerRoom
        });
    }
    const startedNow = !callWasStarting && window.npcManager?.scriptedConversationActive?.() === true;
    if (startedNow) callOpenedBy = { sprite, call: window.npcManager._scriptedCall };
    // The emit handed a call to npc-manager even if it did not start now: it waits behind another
    // (a timed call or the ringer has the slot) or matched one already waiting (a double tap). The
    // call still has the screen to come, so no examine view goes in front of it either.
    const callStartedByClick = startedNow || (window.npcManager?._scriptedCallTaken || 0) > callsTakenBefore;

    // A chair: sit on it, or stand on it when the avatar has no seated frames (seating.js)
    if (window.seating?.trySit(sprite)) return;

    // Handle swivel chair interaction - a jab kicks it
    if (sprite.isSwivelChair && sprite.body) {
        if (window.player && window.playerCombat) {
            window.playerCombat.aimAtChair?.(sprite);
            window.playerCombat.punch('jab');
        }
        return;
    }
    
    // Handle NPC sprite interaction
    if (sprite._isNPC && sprite.npcId) {
        console.log('NPC INTERACTION', { npcId: sprite.npcId });
        // An NPC walking out (systems/npc-walk.js) is leaving: no conversation
        if (window.npcBehaviorManager?.isWalkingOut?.(sprite.npcId)) return;

        // A hostile NPC can't be talked to: say so. No punch: a tap or E never strikes (combat-input.js);
        // the punch button, F and right-click do.
        const isHostile = window.npcHostileSystem && window.npcHostileSystem.isNPCHostile(sprite.npcId);
        if (isHostile) {
            showPastTalkingToast(sprite.npcId); // 7.1i: say why there's no conversation
            return;
        }

        // A scene closes talk (talk-closed.js, scenario talkClosed): the person refuses with the scenario's line
        if (refuseTalkIfClosed(sprite.npcId)) return;

        // SE social-engineering lockout on the person channel (00 §8, S10): a
        // social character who is locked out will not talk until it lifts.
        if (socialChannelLocked(sprite.npcId, 'person')) return;

        // Non-hostile NPCs - start chat minigame
        if (window.MinigameFramework && window.npcManager) {
            const npc = window.npcManager.getNPC(sprite.npcId);
            if (npc) {
                // No story to open: a line of theirs, or nothing (interaction-reach.js)
                if (talkWithoutConversation(sprite.npcId)) return;
                // SE pretext call (06 N5): an NPC carrying a callId runs the pretext
                // flow in person-chat, not plain dialogue. The lab needs only the
                // phone case; a sprite test character exercises this one (P4-G).
                if (npc.callId) { startPretextCall(npc.callId, { npcId: sprite.npcId, channel: 'person' }); return; }
                // Start person-chat minigame with this NPC
                window.MinigameFramework.startMinigame('person-chat', null, {
                    npcId: sprite.npcId,
                    title: npc.displayName || sprite.npcId,
                    disableClose: npc.disableClose === true
                });
                return;
            } else {
                console.warn('NPC not found in manager:', sprite.npcId);
            }
        } else {
            console.warn('MinigameFramework or npcManager not available');
        }
        return;
    }

    if (!sprite.scenarioData) {
        console.warn('Invalid sprite or missing scenario data');
        return;
    }

    // Action menu (action-menu.js): when an object offers more than one action right
    // now (a world keycard the player could clone or take with a cloner in hand; an
    // author-declared `actions` list), show the shared interaction-menu overlay listing
    // the actions instead of acting. Busy-guarded; bypassed on re-entry from the menu's
    // own "Take it" action (sprite._beActionMenuBypass). Loaded dynamically, so reached
    // through window and inert until it is installed.
    if (!sprite._beActionMenuBypass && window.maybeShowObjectActionMenu?.(sprite)) return;

    // Break and mend: a spoiled object refuses its own use only; fitting, its lock and contents,
    // taking and reading carry on. A dispenser's take is refused in dispensers.use too
    if (window.spoiledUseRefusal?.(sprite)) return;

    // A shared PC (NPC_NEEDS_SYSTEM 5.14) somebody is using does not open for the player
    const inUse = window.npcNeedsSystem?.refuseOpening?.(sprite.scenarioData.id || sprite.objectId);
    if (inUse) {
        window.gameAlert?.(inUse, 'info', '', hintToastMs(inUse), { whole: true });
        return;
    }

    // A container hand-off whose read waited for its warning (utils/read-action.js): past the
    // warning, it reads here unless its open is still to be decided. A locked one (flag locks,
    // remote ones too) and a container read when unlock-system.js opens them; a triggerOnInteract
    // object reads when its actions fire; the stage gate further down refuses the open. The range
    // and wall checks pass every hand-off (it has no position).
    {
        const d = sprite.scenarioData;
        const gate = d.minigameData?.requiresGlobal;
        const gated = typeof gate === 'string' && gate && window.gameState?.globalVariables?.[gate] !== true;
        if (d.locked !== true && !gated && !opensAsContainer(d) && !hasTriggerOnInteract(d)) firePendingRead(sprite);
    }

    // A sign-in PC (access model 5.3 and 5.4): the owner at the desk blocks it; else its
    // desktop when pc-sessions.js holds a session for it; else the workstation answer, where
    // only 'accessed' claims the owner's unlocked session and everything else opens the
    // sign-in screen (window.interactLoginPc, unlock-system.js). It never runs the generic flow
    // below (no triggerOnInteract, no unlock, no pickup); the room data marks it
    // hasContents, so it is a container that only its session opens.
    if (sprite.scenarioData.lockType === 'login') {
        if (typeof window.interactLoginPc === 'function') {
            playUISound('lock');
            window.interactLoginPc(sprite);
        } else {
            handleUnlock(sprite, 'item');
        }
        return;
    }

    // A plant that hosts a hidden device, or could take the one the player holds (plant
    // hiding plan, section 5): its click is plant-hiding.js's. Anything else falls through.
    // One with a job of its own got the action menu above; its "Use" (the bypass) skips this.
    if (!sprite._beActionMenuBypass && window.plantHiding?.claims?.(sprite) && !window.hidingPassesThrough?.(sprite)) {
        window.plantHiding.interact(sprite);
        return;
    }

    // A coffee machine, water cooler or fridge with no other job (dispensers.js): the server
    // builds the coffee, water, cake or pizza and the tray shows it. A readable one (the lab's
    // fridge) gets the action menu above instead, and its "Read it" falls through to here.
    if (window.dispensers?.claims?.(sprite)) {
        window.dispensers.use(sprite);
        return;
    }

    // A network jack (slice 9.3a, 4.1): its click is the plant flow in network-links.js
    // (plant, or unplug a device already in it). It never runs the generic flow below.
    if (sprite.scenarioData.networkJack === true) {
        window.networkLinks?.interactJack?.(sprite);
        return;
    }

    // A Wi-Fi access point (slice 9.3b sub-slice W, 5.3): its click is the join flow in
    // network-links.js (an open network joins at once; a keyed one asks for the key).
    if (sprite.scenarioData.wifiAp === true) {
        window.networkLinks?.interactWifiAp?.(sprite);
        return;
    }

    // A planted rogue access point (physical pentest A1, 4.3): its click opens the rogue-ap
    // console (Recon, Clone, Log) through the starter registry. It never runs the generic flow
    // below (no triggerOnInteract, no pickup); the console writes its own globals.
    if (sprite.scenarioData.wifiTwin === true) {
        openWifiTwin(sprite);
        return;
    }

    // A patch panel (pentest slice B1, 5.4): an object with panelPorts opens the patch-panel
    // minigame, whose ports plant through networkLinks.interactJack.
    // A locked panel goes through the normal unlock flow first and opens on the next click.
    if (Array.isArray(sprite.scenarioData.panelPorts)) {
        if (sprite.scenarioData.locked === true) {
            handleUnlock(sprite, 'item');
            return;
        }
        window.startPatchPanelMinigame?.(sprite.scenarioData);
        return;
    }

    // A network link item in the tray (slice 9.3a, 4.1): its own click opens the network
    // view for its foothold. It has no menu, no contents and is never dropped.
    if (sprite.scenarioData.type === 'network_link') {
        if (sprite.scenarioData.footholdId) window.networkLinks?.open?.(sprite.scenarioData.footholdId);
        return;
    }

    // Workstation screen state (workstation-state.js): note whether an unattended workstation
    // was reached open or locked. Emits workstation_accessed / workstation_locked_attempt; the
    // normal interaction below still runs, so the scenario decides what the access yields.
    if (window.workstationState && sprite.scenarioData.id) {
        try { window.workstationState.onInteract(sprite.scenarioData.id); }
        catch (e) { console.warn('[Interaction] workstationState.onInteract failed:', e); }
    }

    // A held wearable (wearables.js): its click puts it on or takes it off. A droppable one
    // gets here from its tray menu's "Put on" / "Take off".
    if (sprite.scenarioData.wearable && window.wearables?.wearableSpec?.(sprite.scenarioData)
        && (window.inventory?.items || []).includes(sprite)) {
        window.wearables.toggle(sprite);
        return;
    }

    // A PC with a sticky note on its screen in some states (`postitNoteVariants`, ca09): the click
    // shows the note in the shared sign-in view (the post-it m01's Derek PC shows). The PC itself
    // is not signed in to: the password the note carries is never checked against a lock here.
    const noteNow = requiresItemModule.pcPostitVariantNow?.(sprite.scenarioData);
    if (noteNow && window.startPasswordMinigame) {
        window.startPasswordMinigame(sprite, 'item', null, () => {}, { postitNote: noteNow.note, showPostit: true, maxAttempts: 3,
            submitText: noteNow.submitText, hideNotepadButton: true });
        return;
    }

    // triggerOnInteract: fire scenario-defined actions immediately on interaction,
    // with no minigame or flag entry required. Defined at the object's top level in the scenario.
    if (hasTriggerOnInteract(sprite.scenarioData)) {
        // A locked object that grants one of its own route facts (topic clues' objectTexts wire exactly this:
        // a grant_fact on a fact in routeFacts) opens its lock first and gives nothing before (ENGINE_FIX_EXTRAS 2).
        // Once it opens, the same tap goes on to the grant (review R2, minor 3: unlockTarget calls _afterUnlockTap).
        // `lockFirst` on a password lock (a sign-in screen) does the same: nothing fires until it opens, and the
        // opening tap goes on to the actions.
        if (lockedRouteGrant(sprite.scenarioData) || lockedPasswordTrigger(sprite.scenarioData)) {
            const after = () => { stopWatching?.(); tapWhenFree(sprite); };
            sprite._afterUnlockTap = after;
            const stopWatching = dropAfterUnlockTapOnCancel(sprite, after);
            handleUnlock(sprite, 'item');
            return;
        }
        // requiresItem: gate the trigger on the player carrying a named piece of kit
        // (a type, id or name, or an array of any of those). Lets a scenario make an
        // interaction a real "deploy the item you carried here" action — e.g. clip a
        // keylogger onto a PC, drop a rogue USB — instead of firing on a bare click.
        // Without the item the actions don't fire; requiresItemHint names what's needed.
        // consumesItem then removes that item from the inventory (and the server copy),
        // so the kit is "left" on the target. Generic engine primitive; no import needed.
        const req = sprite.scenarioData.requiresItem;
        if (req) {
            // One request at a time (privilege plan, one request at a time): an object whose
            // gated plant is awaiting its answer does nothing on a further interact.
            const plantObjectId = sprite.scenarioData.id || sprite.objectId || null;
            if (plantObjectId && applyActionsModule.plantsInFlight?.has(plantObjectId)) {
                console.log('[Interaction] plant already in flight for:', plantObjectId);
                return;
            }
            // takeBack (systems/take-back.js): a device of ours fitted here is offered back first
            if (plantObjectId && window.takeBack?.fittedItemFor?.(plantObjectId)) {
                window.takeBack.offerFor(sprite.scenarioData);
                return;
            }
            const wanted = Array.isArray(req) ? req : [req];
            const inFlightItems = applyActionsModule.itemsInFlight;
            const matching = (window.inventory?.items || []).filter(it => {
                const d = it?.scenarioData || {};
                // An item a gated plant is spending is not offered to another object
                if (d.id && inFlightItems?.has(d.id)) return false;
                return wanted.includes(d.type) || wanted.includes(d.id) || wanted.includes(d.name);
            });
            // The USB policy (access slice 9.2 U, plan 7): the first matching item the object's
            // policy accepts; refused only when every matching item is refused
            // The fourth argument is the strict boolean of the session mirror (S5a): an admin
            // session lets the stick through; the server judges again on the remove.
            const plantAdmin = window.pcSessions?.plantAdmin?.(sprite.scenarioData) === true;
            const plant = plantRefusal(matching, sprite.scenarioData, window.gameScenario, { admin: plantAdmin });
            if (plant.refusal) {
                const objectId = sprite.scenarioData.id || sprite.objectId || null;
                window.gameAlert?.(plant.refusal, 'warning', '', hintToastMs(plant.refusal), { whole: true });
                window.eventDispatcher?.emit(`usb_refused:${objectId}`, {
                    objectId, itemId: plant.refusedItem?.scenarioData?.id || null, usbClass: plant.usbClass || null
                });
                return;
            }
            const held = plant.item;
            if (!held) {
                // requiresItemHintVariants gives one hint per state (first match wins).
                const hint = requiresItemHint(sprite.scenarioData);
                window.gameAlert?.(hint, 'info', '', hintToastMs(hint), { whole: true });
                return;
            }
            // requiresItemCondition: the item is held, but this is not the moment to use it
            // (the keylogger while Chris is still at her desk). Nothing fires or is consumed.
            const notNow = requiresItemModule.requiresItemConditionRefusal?.(sprite.scenarioData);
            if (notNow) {
                window.gameAlert?.(notNow, 'info', '', hintToastMs(notNow), { whole: true });
                return;
            }
            // affordance.busyBlocksFitting: not while somebody is using it. Nothing fires or is consumed.
            const busy = window.npcNeedsSystem?.refuseFitting?.(sprite.scenarioData.id || sprite.objectId, sprite.scenarioData);
            if (busy) {
                window.gameAlert?.(busy, 'info', '', hintToastMs(busy), { whole: true });
                return;
            }
            console.log('[Interaction] triggerOnInteract (requiresItem ok) firing for:', sprite.scenarioData.name || sprite.objectId);
            // A gated plant (the policy refuses this item without admin): the server judges the
            // remove, so it is sent first and awaited (below); every other plant is as before.
            const heldId = held?.scenarioData?.id;
            const plantId = sprite.scenarioData.id || null;
            const gatedPlant = !!(sprite.scenarioData.consumesItem && heldId && plantId
                && typeof applyActionsModule.sendGatedRemove === 'function'
                && window.pcPolicy?.gatedRemove?.(held, sprite.scenarioData, window.gameScenario) === true);
            if (!gatedPlant) {
                firePendingRead(sprite);
                applyActions(sprite.scenarioData.triggerOnInteract, { source: 'object_interact', objectId: sprite.scenarioData.id || null, objectData: sprite.scenarioData });
                if (sprite.scenarioData.consumesItem) {
                    try {
                        window.removeFromInventory?.(held);
                        const id = held?.scenarioData?.id;
                        window.takeBack?.noteFitted?.(sprite.scenarioData, id, held.scenarioData?.name, held.scenarioData);
                        window.spotChanged?.(sprite);
                        // used_on names this object, so the server records the plant (capture
                        // proofs, engine plan section 6); awaited with one retry in apply-actions.js
                        if (id) window.sendInventoryRemove?.(id, { usedOn: sprite.scenarioData.id || null });
                    } catch (err) {
                        console.warn('[Interaction] Could not consume kit item:', err);
                    }
                }
                return;
            }
            // The item leaves the tray and the actions fire only on success; a refusal keeps the
            // item and shows its line, through the helper apply-actions.js shares.
            applyActionsModule.sendGatedRemove(heldId, plantId, {}).then(ok => {
                if (!ok) return;
                try { window.removeFromInventory?.(held); } catch (err) {
                    console.warn('[Interaction] Could not consume kit item:', err);
                }
                window.takeBack?.noteFitted?.(sprite.scenarioData, heldId, held.scenarioData?.name, held.scenarioData);
                firePendingRead(sprite);
                applyActions(sprite.scenarioData.triggerOnInteract, { source: 'object_interact', objectId: plantId, objectData: sprite.scenarioData });
                window.spotChanged?.(sprite);
            }).catch(err => console.warn('[Interaction] gated plant follow-up failed:', err));
            return;
        }
        // No requiresItem: a list holding a gated remove_item still takes one request at a time
        const plainId = sprite.scenarioData.id || sprite.objectId || null;
        if (plainId && applyActionsModule.plantsInFlight?.has(plainId)) {
            console.log('[Interaction] plant already in flight for:', plainId);
            return;
        }
        console.log('[Interaction] triggerOnInteract firing for:', sprite.scenarioData.name || sprite.objectId);
        // A readable note or file that carries a dealt clue (readsAfterRouteGrant): the grant goes first, then the
        // tap carries on to the normal reader below. Its "Noted" toast waits for the reader and shows once it closes.
        const d = sprite.scenarioData;
        const clue = d.clueText === true && grantsOwnRouteFact(d);
        const nothingNew = clue && (d.clueEarned === true || conditionalText.routeObjectHeld?.(d) === true);
        const readsOn = readsAfterRouteGrant(d) || (clue && !!resolveObjectField(d, 'observations', ''));
        const waits = readsOn && waitsForClaimedText(sprite.scenarioData);
        if (readsOn) window.expectPanelWithin?.(waits ? CLAIM_WAIT_MS + 200 : 1500);
        firePendingRead(sprite);
        if (nothingNew && readsOn) window.gameAlert?.(window.deductionStrings?.routeHeld || "Nothing here you don't already have.", 'info', '', 4000);
        if (waits) {
            readAfterClaim(sprite, callStartedByClick);
            return;
        }
        applyActions(sprite.scenarioData.triggerOnInteract, { source: 'object_interact', objectId: sprite.scenarioData.id || null, objectData: sprite.scenarioData });
        if (!readsOn) return;
    }

    tapAfterTriggers(sprite, callStartedByClick);
}

/** How long a tap waits for the claim that brings a clue's text before it says the case file was not reached. */
const CLAIM_WAIT_MS = 3000;
const claimWaits = new Set(); // the scenarioData of taps still waiting: a second tap meanwhile is the same tap

/** True while a tap waits for its clue's text (container-minigame.js holds its way back until then). */
export function readerClaimPending() { return claimWaits.size > 0; }
if (typeof window !== 'undefined') window.readerClaimPending = readerClaimPending;

/**
 * A deduction case's page holds the author's words for a clue it has not earned (`routeObject`, a numeric route), so the
 * reader waits for the claim. `clueEarned` (set by the server, or by the claim this session): the text is already here.
 */
function waitsForClaimedText(data) {
    return data.routeObject === true && data.clueEarned !== true
        && data.triggerOnInteract.some((a) => a && a.type === 'grant_fact' && !a.fact && typeof a.route === 'number');
}

function readAfterClaim(sprite, callStartedByClick) {
    const data = sprite.scenarioData;
    if (claimWaits.has(data)) return;
    claimWaits.add(data);
    const room = window.currentPlayerRoom;
    const openThen = window.MinigameFramework?.currentMinigame || null;
    const containerBack = window.pendingContainerReturn || null;
    let done = false;
    let timer = null;
    const settle = (result) => {
        if (done) return;
        done = true;
        clearTimeout(timer);
        claimWaits.delete(data);
        const now = window.MinigameFramework?.currentMinigame || null;
        // never the author's words as if they were the clue: without the claim's text, no reader
        if (!result?.granted || data.clueEarned !== true) {
            window.gameAlert?.(window.deductionStrings?.reachFailed || "Couldn't reach the case file. Try again.", 'warning', '', 3500);
            sprite.onOpenSettled?.();
            if (containerBack) containerBack.unread = true;
            if (containerBack && window.pendingContainerReturn === containerBack && !now) window.returnToContainerAfterNotes?.();
            return;
        }
        // The player has moved on: the clue is held now, so the next tap opens at once
        if (window.currentPlayerRoom !== room || (now && now !== openThen)) return;
        tapAfterTriggers(sprite, callStartedByClick);
    };
    timer = setTimeout(() => settle(null), CLAIM_WAIT_MS);
    applyActions(data.triggerOnInteract, { source: 'object_interact', objectId: data.id || null, objectData: data, onClaimSettled: settle });
}

/** The rest of a tap, after its triggerOnInteract: the object's own handling (reader, container, lock...). */
function tapAfterTriggers(sprite, callStartedByClick) {
    // Consumables (coffee, snacks, a first aid kit) heal the player and are used up (7.1c).
    // A takeable one is picked up first and used from the inventory. This comes before the
    // drop branch so a droppable one (pizza, cake) is eaten; "Drop here" stays a menu entry.
    if (shouldConsumeOnInteract(sprite, window.inventory?.items)) {
        useConsumable(sprite);
        return;
    }

    // Droppable inventory items (item-drop.js) go down at the player's feet as a
    // world object an interested NPC can collect (npc-needs.js). A tray click on one
    // opens its menu instead (inventory-menu.js) and never gets here; this branch is
    // for every other caller, such as the test bridge.
    if (isDroppableInventoryItem(sprite, window.inventory?.items)) {
        dropInventoryItem(sprite);
        return;
    }

    // Notify tutorial when inventory item is clicked
    // Fixed world objects are takeable: false too, so the item must be in the tray
    if (window.inventory?.items?.includes(sprite) && window.getTutorialManager) {
        const tutorialManager = window.getTutorialManager();
        tutorialManager.notifyPlayerClickedInventoryItem();
    }

    // Handle keycard cloning (when clicked from inventory)
    // Only intercept if the card is already in inventory (takeable === false).
    // If takeable is true the card is still in the world and should be picked up normally.
    if (sprite.scenarioData.type === 'keycard' && sprite.scenarioData.takeable === false) {
        console.log('KEYCARD INTERACTION (inventory) - checking for cloner');

        // The cloner is already open (e.g. mid-read from a conversation): starting it
        // again in clone mode would end that minigame and lose the read (as E-H).
        if (window.MinigameFramework?.isOpen?.('rfid')) {
            console.log('RFID minigame already open; ignoring keycard click');
            return;
        }

        // Check if player has RFID cloner
        const hasCloner = window.inventory.items.some(item =>
            item && item.scenarioData &&
            item.scenarioData.type === 'rfid_cloner'
        );

        if (hasCloner) {
            // Start RFID minigame in clone mode
            console.log('Starting RFID clone for keycard:', sprite.scenarioData.name);
            if (window.startRFIDMinigame) {
                window.startRFIDMinigame(null, null, {
                    mode: 'clone',
                    cardToClone: sprite.scenarioData,
                    // Where the card is, so recordCloneOnServer builds the source (SYNC_DELTAS_PLAN
                    // 5.2): a world card by its stamped id, a held badge with no id by held_card.
                    cloneFrom: (typeof sprite.objectId === 'string' && sprite.objectId.startsWith('inventory_')) ? 'inventory' : 'world'
                });
            } else {
                window.gameAlert('RFID minigame not available', 'error', 'Error', 3000);
            }
        } else {
            window.gameAlert('You need an RFID cloner to clone this card', 'info', 'No Cloner', 3000);
        }
        return; // Early return
    }

    // Laptop-type tools (workstation, lab workstation, VM launcher, launch device) are only
    // picked up: they add to the inventory with a notice and are opened from the inventory.
    // Opening one on its own put its screen over the player and blocked movement (m02 ward
    // clerk's laptop). The notice is inventory.js pickupToast, shown once by announcePickup.
    const PICKUP_ONLY_TYPES = new Set([
        'workstation', 'lab-workstation',
        'vm-launcher', 'vm_launcher',
        'launch-device'
    ]);
    if (sprite.scenarioData.takeable && PICKUP_ONLY_TYPES.has(sprite.scenarioData.type)) {
        playUISound('item');
        Promise.resolve(addToInventory(sprite)).then(res => { window.announcePickup?.(sprite, res); });
        return;
    }

    // Phones and terminals: pick up on first interaction, open 1 second later.
    // Covers any item type whose in-inventory interaction opens a minigame or tool.
    // The specific handlers below already handle the takeable=false (in-inventory) case.
    const PICKUP_THEN_INTERACT_TYPES = new Set([
        'phone',
        'mail_terminal',  // SE: a takeable mail terminal is carried and opened from inventory (00 S14)
        'phone_friendface' // q35: a Friendface phone, opened from inventory
    ]);
    if (sprite.scenarioData.takeable && PICKUP_THEN_INTERACT_TYPES.has(sprite.scenarioData.type)) {
        // A locked takeable mail terminal must be unlocked before it is picked up and
        // opened from inventory, or the lock is skipped entirely (the pickup re-enters
        // this handler with no lock test). Send it to the unlock flow first; once
        // unlocked it is picked up on the next interaction (00 S14). Scoped to
        // mail_terminal (N-3): the other pickup types keep their prior behaviour.
        if (sprite.scenarioData.type === 'mail_terminal' && sprite.scenarioData.locked === true) {
            handleUnlock(sprite, 'item');
            return;
        }
        playUISound('item');
        // The tool opens a second later: the pickup toast waits for it and shows once it
        // closes, not a glimpse that is pulled back and shown again (review m1, F13/F24)
        window.expectPanelWithin?.(1500);
        // Open it only once the pickup has answered (review R1 M1). A refusal or a network
        // failure leaves the floor copy takeable, so reopening it re-entered this branch:
        // a POST, a sound and an error alert every second. A duplicate opens the copy the
        // player already holds instead of the floor copy, which would loop the same way.
        const pickedAt = Date.now();
        Promise.resolve(addToInventory(sprite)).then(res => {
            window.announcePickup?.(sprite, res);
            let target = null;
            if (res?.ok === true && res.reason === 'added') target = sprite;
            else if (res?.ok === true && res.reason === 'already' && res.item && res.item !== sprite &&
                     res.item.scenarioData?.takeable !== true) target = res.item;
            if (!target) return;
            setTimeout(() => {
                // A pickup mapping may already have opened this phone's thread (m02 Ghost terminal:
                // item_picked_up:phone -> phone-chat at knot start). Opening the contact list over it
                // 1 s later threw the typing opening away, so leave a thread that is already open.
                const open = window.MinigameFramework?.currentMinigame;
                if (sprite.scenarioData.type === 'phone' && open && open.gameState?.isActive && open.phoneId &&
                    open.phoneId === sprite.scenarioData.phoneId) return;
                handleObjectInteraction(target);
            }, Math.max(0, 1000 - (Date.now() - pickedAt)));
        });
        return;
    }

    // A held code device (ops layer S8a, plan 5.3): a click in the inventory opens its scene
    // alone, which reads the code the server shows for the held item. A loose one (takeable) is
    // picked up by the generic path, never opened.
    // Held means in the inventory: one lying in a room with takeable false is no device in hand
    if (sprite.scenarioData.type === 'code_device' && !sprite.scenarioData.takeable &&
        Array.isArray(window.inventory?.items) && window.inventory.items.includes(sprite)) {
        if (typeof window.startCodeDevice === 'function') {
            window.startCodeDevice({ itemId: sprite.scenarioData.id });
        } else {
            window.gameAlert('Code device unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle the Crypto Workstation - pick it up if takeable, or use it if in inventory
    if (sprite.scenarioData.type === "workstation") {
        // If it's in inventory (marked as non-takeable), open it
        if (!sprite.scenarioData.takeable) {
            // A fixed station may name a different screen: opensScreen "biometrics" shows the
            // player's lifted prints (a fingerprint analysis station), not the Crypto Workstation
            if (sprite.scenarioData.opensScreen === 'biometrics') {
                if (window.startBiometricsMinigame) {
                    window.startBiometricsMinigame(sprite);
                } else {
                    window.gameAlert('Fingerprint station not available', 'error', 'Error', 3000);
                }
                return;
            }
            console.log('OPENING WORKSTATION FROM INVENTORY');
            if (window.openCryptoWorkstation) {
                window.openCryptoWorkstation();
            } else {
                window.gameAlert('Crypto workstation not available', 'error', 'Error', 3000);
            }
            return;
        }
        
        // A takeable one is picked up by the pickup-only branch above.
        return;
    }
    
    // Handle the Lab Workstation - opens lab sheets in iframe
    if (sprite.scenarioData.type === "lab-workstation") {
        // If it's in inventory (marked as non-takeable), open it
        if (!sprite.scenarioData.takeable) {
            console.log('OPENING LAB WORKSTATION FROM INVENTORY');
            const labUrl = sprite.scenarioData.labUrl || sprite.scenarioData.url;
            if (labUrl && window.openLabWorkstation) {
                window.openLabWorkstation(labUrl);
            } else {
                window.gameAlert('Lab workstation not available', 'error', 'Error', 3000);
            }
            return;
        }
        
        // A takeable one is picked up by the pickup-only branch above.
        return;
    }
    
    // Handle the Notepad - open notes minigame
    if (sprite.scenarioData.type === "notepad") {
        if (window.startNotesMinigame) {
            // Check if notes minigame is specifically already running
            if (window.MinigameFramework && window.MinigameFramework.currentMinigame && 
                window.MinigameFramework.currentMinigame.navigateToNoteIndex) {
                console.log('Notes minigame already running, navigating to notepad note instead');
                // If notes minigame is already running, switch it to the notebook at that note
                // (a pager, filed or hideNavigation reader only navigates)
                const reader = window.MinigameFramework.currentMinigame;
                const index = window.notepadStartIndex?.() ?? 0;
                if (reader.openNotebook) reader.openNotebook(index);
                else reader.navigateToNoteIndex(index);
                return;
            }
            
            // Open on the newest note when one was added since the notepad was last looked
            // at, else on the page last shown (notes-minigame.js notepadStartIndex)
            // Create a minimal item just for navigation - no auto-add needed
            const notepadItem = {
                scenarioData: {
                    type: 'notepad',
                    name: 'Notepad'
                }
            };
            window.startNotesMinigame(notepadItem, '', '', window.notepadStartIndex?.() ?? 0, false, false);
            return;
        }
    }
    
    // Handle the BLE Scanner - only open minigame if it's already in inventory
    if (sprite.scenarioData.type === "ble_scanner") {
        const isInventoryItem = sprite.objectId && sprite.objectId.startsWith('inventory_');
        if (isInventoryItem && window.startBleScannerMinigame) {
            console.log('Starting BLE scanner minigame from inventory');
            window.startBleScannerMinigame(sprite);
            return;
        }
    }

    // Handle the Bluetooth Scanner - only open minigame if it's already in inventory
    if (sprite.scenarioData.type === "bluetooth_scanner") {
        // Check if this is an inventory item (clicked from inventory)
        const isInventoryItem = sprite.objectId && sprite.objectId.startsWith('inventory_');
        
        if (isInventoryItem && window.startBluetoothScannerMinigame) {
            console.log('Starting bluetooth scanner minigame from inventory');
            window.startBluetoothScannerMinigame(sprite);
            return;
        }
        // If it's not in inventory, let it fall through to the takeable logic below
    }
    
    // Handle the Fingerprint Kit - only open minigame if it's already in inventory
    if (sprite.scenarioData.type === "fingerprint_kit") {
        // Check if this is an inventory item (clicked from inventory)
        const isInventoryItem = sprite.objectId && sprite.objectId.startsWith('inventory_');
        
        if (isInventoryItem && window.startBiometricsMinigame) {
            console.log('Starting biometrics minigame from inventory');
            window.startBiometricsMinigame(sprite);
            return;
        }
        // If it's not in inventory, let it fall through to the takeable logic below
    }

    // Handle the RFID Cloner (RFID Flipper) - only open minigame if it's already in inventory
    if (sprite.scenarioData.type === "rfid_cloner") {
        // Check if this is an inventory item (clicked from inventory)
        const isInventoryItem = sprite.objectId && sprite.objectId.startsWith('inventory_');
        
        // The cloner is already open (e.g. mid-read from a conversation): starting it
        // again in unlock mode would end that minigame and lose the read (E-H).
        if (isInventoryItem && window.MinigameFramework?.isOpen?.('rfid')) {
            console.log('RFID minigame already open; ignoring cloner click');
            return;
        }
        if (isInventoryItem && window.startRFIDMinigame) {
            console.log('Starting RFID minigame from inventory (unlock mode)');
            window.startRFIDMinigame(null, null, {
                mode: 'unlock',
                // The copier's Read lists the keycards held, to copy one (it said "No
                // keycards in inventory" while one was held: UX slice 3a R5)
                availableCards: ((window.inventory && window.inventory.items) || []).filter(item =>
                    item && item.scenarioData && item.scenarioData.type === 'keycard'),
                hasCloner: true
            });
            return;
        }
        // If it's not in inventory, let it fall through to the takeable logic below
    }
    
    // The carried PIN cracker works at the pad by itself, so a tap only says how it is used
    // (with words of its own it falls through and shows those)
    if (sprite.scenarioData.type === "pin-cracker") {
        const isInventoryItem = sprite.objectId && sprite.objectId.startsWith('inventory_');
        if (isInventoryItem && !sprite.scenarioData.observations && !sprite.scenarioData.text) {
            window.gameAlert('Use it at a PIN pad: its lights help you work out the code.', 'info', `${sprite.scenarioData.name}.`, 3000);
            return;
        }
    }

    // Handle VM Launcher interaction
    if (sprite.scenarioData.type === "vm-launcher" || sprite.scenarioData.type === "vm_launcher") {
        console.log('VM Launcher interaction:', sprite.scenarioData);
        if (window.MinigameFramework) {
            // Get VM data from scenario
            const vm = sprite.scenarioData.vm || null;
            const hacktivityMode = sprite.scenarioData.hacktivityMode || window.breakEscapeConfig?.hacktivityMode || false;
            
            window.MinigameFramework.startMinigame('vm-launcher', null, {
                title: sprite.scenarioData.name || 'VM Console Access',
                vm: vm,
                hacktivityMode: hacktivityMode,
                stationId: sprite.scenarioData.id || sprite.objectId,
                showPostit: sprite.scenarioData.showPostit || false,
                postitNote: sprite.scenarioData.postitNote || '',
                flagNote: sprite.scenarioData.flagNote || ''
            });
            return;
        }
    }

    // Handle SIEM dashboard consoles by object type (not lockType)
    if (sprite.scenarioData.type === 'siem_dashboard') {
        console.log('SIEM dashboard interaction:', sprite.scenarioData);

        if (window.startSiemMinigame) {
            window.startSiemMinigame(sprite, (success, result) => {
                console.log('SIEM minigame closed', { success, result });

                // Match existing unlock flow: only mark unlock progress on successful completion.
                if (!success) return;

                const siemObjectId = sprite.scenarioData.id || sprite.objectId;
                if (window.gameState) {
                    window.gameState.unlockedObjects = window.gameState.unlockedObjects || [];
                    if (siemObjectId && !window.gameState.unlockedObjects.includes(siemObjectId)) {
                        window.gameState.unlockedObjects.push(siemObjectId);
                    }
                }

                if (window.eventDispatcher) {
                    window.eventDispatcher.emit('item_unlocked', {
                        itemId: siemObjectId,
                        itemType: sprite.scenarioData.type,
                        itemName: sprite.scenarioData.name
                    });
                }
            }, {
                timeLimitSec: sprite.scenarioData.timeLimitSec
            });
        } else {
            window.gameAlert('SIEM minigame unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle infusion pump terminal (MG-08)
    if (sprite.scenarioData.type === 'infusion_pump') {
        console.log('Infusion pump interaction:', sprite.scenarioData);
        if (window.startInfusionPumpMinigame) {
            window.startInfusionPumpMinigame(sprite, 'item', (success) => {
                console.log('Infusion pump minigame closed, success:', success);
            });
        } else {
            window.gameAlert('Pump terminal unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle MG14 EHR terminal by object id.
    if (sprite.scenarioData.id === 'ehr_terminal') {
        console.log('EHR terminal interaction:', sprite.scenarioData);

        if (window.startEhrTerminalMinigame) {
            window.startEhrTerminalMinigame(sprite);
        } else {
            window.gameAlert('EHR terminal unavailable.', 'error', 'Error', 3000);
                  }
        return;
    }
  
    // Social-engineering overlays and exercise stations open through the starter registry
    // (systems/minigame-registry.js), the same table ink's #trigger_minigame and the
    // openMinigame event-mapping action use. The mail terminal branch sits after the generic
    // lock check (near the phone branch), so a locked terminal reaches handleUnlock first
    // (00 S14, P1-F). Types: case-file, osint-workstation, triage-workstation,
    // authenticator-device, kiosk, page-builder, report-workstation, exercise-station.
    const objectType = sprite.scenarioData.type;
    if (objectType !== 'mail_terminal' && hasMinigameStarter(objectType)) {
        // Optional stage gate: an object whose minigameData sets `requiresGlobal` stays locked
        // until that global is true, showing `lockedMessage` (R-b5). The report workstation keys
        // it on the phishing stage (sends_done) so the report can't be written out of order; the
        // SE lab's remote desktop keys it on the exe foothold (phish_lord_foothold). Read from the
        // object's own minigameData, so it is inert for any object that does not set it.
        const gate = sprite.scenarioData.minigameData && sprite.scenarioData.minigameData.requiresGlobal;
        if (typeof gate === 'string' && gate &&
            !(window.gameState && window.gameState.globalVariables && window.gameState.globalVariables[gate] === true)) {
            const msg = (sprite.scenarioData.minigameData && sprite.scenarioData.minigameData.lockedMessage) ||
                'This is not available yet.';
            window.gameAlert(msg, 'info', sprite.scenarioData.name || 'Locked', 3500);
            return;
        }
        startRegisteredMinigame(objectType, sprite);
        return;
    }

    // Handle Major Incident Command Board
    if (sprite.scenarioData.type === 'command_board') {
        if (window.startCommandBoardMinigame) {
            window.startCommandBoardMinigame(sprite);
        } else {
            window.gameAlert('Command board unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Claims Management System terminal (SIS03 MG-01)
    if (sprite.scenarioData.id === 'claims_management_system' ||
        sprite.scenarioData.type === 'cms_terminal') {
        if (window.startClaimsManagementSystemMinigame) {
            window.startClaimsManagementSystemMinigame(sprite);
        } else {
            window.gameAlert('Claims management terminal unavailable.', 'error', 'Error', 3000);
        }
        return;
    }
    
    // Handle Warranty Compliance Checklist (SIS03 MG-04)
    if (sprite.scenarioData.id === 'warranty_checklist' ||
        sprite.scenarioData.type === 'warranty_checklist') {
        if (window.startWarrantyChecklistMinigame) {
            window.startWarrantyChecklistMinigame(sprite);
        } else {
            window.gameAlert('Warranty checklist unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Blockchain Explorer
    if (sprite.scenarioData.interactionType === 'blockchain_explorer') {
        if (window.startBlockchainExplorerMinigame) {
            window.startBlockchainExplorerMinigame(sprite);
        } else {
            window.gameAlert('Chain analysis terminal unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Shredded Document Reconstruction (MG-B)
    if (sprite.scenarioData.type === 'shredder' ||
        sprite.scenarioData.interactionType === 'shredded_document') {
        if (window.startShreddedDocumentMinigame) {
            window.startShreddedDocumentMinigame(sprite);
        } else {
            window.gameAlert('Shredded document unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Flag Station / Launch Device interaction
    if (sprite.scenarioData.type === "flag-station" ||
        sprite.scenarioData.type === "flag_station" ||
        sprite.scenarioData.type === "launch-device") {
        console.log('Flag Station interaction:', sprite.scenarioData);
        // Optional stage gate, the same check as the generic requiresGlobal gate further down
        // (that one is never reached for this type). Inert unless minigameData.requiresGlobal is set.
        {
            const md = sprite.scenarioData.minigameData;
            const gate = md && md.requiresGlobal;
            if (typeof gate === 'string' && gate &&
                !(window.gameState && window.gameState.globalVariables && window.gameState.globalVariables[gate] === true)) {
                window.gameAlert(md.lockedMessage || 'This is not available yet.', 'info', sprite.scenarioData.name || 'Locked', 3500);
                return;
            }
        }
        if (window.MinigameFramework) {
            window.MinigameFramework.startMinigame('flag-station', null, {
                title:             sprite.scenarioData.name || 'Flag Submission Terminal',
                stationId:         sprite.scenarioData.id || sprite.scenarioData.name || sprite.objectId,
                stationName:       sprite.scenarioData.name,
                mode:              sprite.scenarioData.mode || 'standard',
                // Server sends a count, not the values (see Game#filter_requires_and_contents_recursive).
                flagCount:         sprite.scenarioData.flagCount ?? (sprite.scenarioData.flags || []).length,
                acceptsVms:        sprite.scenarioData.acceptsVms || [],
                acceptsVmLabels:   sprite.scenarioData.acceptsVmLabels || null,
                onAbort:           sprite.scenarioData.onAbort  || null,
                onLaunch:          sprite.scenarioData.onLaunch || null,
                abortConfirmText:  sprite.scenarioData.abortConfirmText  || null,
                launchConfirmText: sprite.scenarioData.launchConfirmText || null,
                operationName:     sprite.scenarioData.operationName || null,
                abortedText:       sprite.scenarioData.abortedText  || null,
                launchedText:      sprite.scenarioData.launchedText || null,
                promptText:        sprite.scenarioData.promptText || null,
                armedTextWhenGlobal: sprite.scenarioData.armedTextWhenGlobal || null,
                launchedByGlobal:    sprite.scenarioData.launchedByGlobal || null,
                launchedPromptText:  sprite.scenarioData.launchedPromptText || null,
                flagsAllSubmitted: sprite.scenarioData.flagsAllSubmitted === true,
                flagRewards:       Array.isArray(sprite.scenarioData.flagRewards) ? sprite.scenarioData.flagRewards : [],
                // This station's own submitted flags, from the server (never the game-wide list)
                submittedFlags:    Array.isArray(sprite.scenarioData.submittedFlags) ? sprite.scenarioData.submittedFlags : undefined,
                gameId:            window.breakEscapeConfig?.gameId || window.gameConfig?.gameId
            });
            return;
        }
    }
    
    // Handle Network Segmentation Map interaction
    if (sprite.scenarioData.type === "network-segmentation-map" ||
        sprite.scenarioData.type === "network_segmentation_map") {
        console.log('Network Segmentation Map interaction:', sprite.scenarioData);
        if (window.startNetworkSegmentationMapMinigame) {
            window.startNetworkSegmentationMapMinigame(sprite.scenarioData.minigameData || sprite.scenarioData, {
                onComplete: (success) => {
                    console.log('[NSM] Interaction complete, network_isolated:', success);
                }
            });
        } else {
            console.error('[NSM] startNetworkSegmentationMapMinigame not available');
        }
        return;
    }

    // Handle SIS configuration panel interaction
    if (sprite.scenarioData.id === 'sis_config_panel' ||
        sprite.scenarioData.type === 'sis_config_panel') {
        console.log('SIS config panel interaction:', sprite.scenarioData);

        if (window.startSisConfigThresholdMinigame) {
            window.startSisConfigThresholdMinigame(sprite);
        } else {
            window.gameAlert('SIS configuration minigame unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle SCADA Historian Terminal (VM-01 sis02)
    if (sprite.scenarioData.type === 'scada_historian') {
        const minigameId = sprite.scenarioData?.minigameData?.minigameId || 'scada-historian';
        if (window.MinigameFramework) {
            if (!window.MinigameFramework.mainGameScene)
                window.MinigameFramework.init(window.game);
            window.MinigameFramework.startMinigame(minigameId, null, {
                title: sprite.scenarioData?.title || 'SCADA Historian',
                showCancel: true,
                cancelText: 'Close',
                sprite
            });
        }
        return;
    }

    // Handle Log Filter Terminal (VM-02 sis02 / MG-06 sis01)
    if (sprite.scenarioData.type === 'log_filter_terminal') {
        const minigameId = sprite.scenarioData?.minigameData?.minigameId || 'log-filter';
        if (window.MinigameFramework) {
            if (!window.MinigameFramework.mainGameScene)
                window.MinigameFramework.init(window.game);
            window.MinigameFramework.startMinigame(minigameId, null, {
                title: sprite.scenarioData?.title || 'Access Log Analyser',
                showCancel: true,
                cancelText: 'Close',
                sprite
            });
        }
        return;
    }
  
    // Handle Ops Log Terminal (ops log plan 5.2): the reader's id is its own scenario id, never
    // sprite.objectId (a throwaway when opened from a desktop); sourceRoute rides along
    // A locked reader (an rfid badge reader, say) goes through the normal unlock flow first, like a
    // locked patch panel: the server only serves its rows once the object's lock is open.
    if (sprite.scenarioData.type === 'ops_log_terminal') {
        if (sprite.scenarioData.locked === true) {
            handleUnlock(sprite, 'item');
            return;
        }
        openOpsLogTerminal(sprite);
        return;
    }

    // Handle Drug Library Integrity Terminal (MG-09 sis01)
    if (sprite.scenarioData.type === 'drug_library_terminal') {
        console.log('Drug library dispatch firing, calling starter...', { fn: typeof window.startDrugLibraryIntegrityMinigame });
        if (window.startDrugLibraryIntegrityMinigame) {
            window.startDrugLibraryIntegrityMinigame(sprite);
        } else {
            window.gameAlert('Drug Library terminal unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Backup Recovery Console (MG-07)
    if (sprite.scenarioData.type === 'backup_recovery') {
        if (window.startBackupRecoveryMinigame) {
            window.startBackupRecoveryMinigame(sprite, 'backup_recovery', (success) => {
                console.log('Backup recovery minigame closed', { success });
            });
        } else {
            window.gameAlert('Backup recovery console unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle NCSC Attribution Brief (MG-03 sis03)
    if (sprite.scenarioData.type === 'ncsc_brief') {
        if (window.startNcscBriefMinigame) {
            window.startNcscBriefMinigame(sprite);
        } else {
            window.gameAlert('NCSC Brief unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Forensic Data Platform terminal (MG-02 sis03)
    if (sprite.scenarioData.type === 'forensic_data_platform') {
        console.log('Forensic Data Platform interaction:', sprite.scenarioData);
        if (window.startForensicDataPlatformMinigame) {
            window.startForensicDataPlatformMinigame(sprite.scenarioData.minigameData || sprite.scenarioData, {
                onComplete: () => {}
            });
        } else {
            window.gameAlert('Forensic Data Platform unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle Coverage Decision Form (MG-05 sis03)
    if (sprite.scenarioData.type === 'coverage_decision_form') {
        // The same stage gate as the generic one below (this branch returns before it): inert unless set
        const formGate = sprite.scenarioData.minigameData && sprite.scenarioData.minigameData.requiresGlobal;
        if (typeof formGate === 'string' && formGate &&
            !(window.gameState && window.gameState.globalVariables && window.gameState.globalVariables[formGate] === true)) {
            window.gameAlert(sprite.scenarioData.minigameData.lockedMessage || 'This is not available yet.', 'info', sprite.scenarioData.name || 'Locked', 3500);
            return;
        }
        if (window.startCoverageDecisionFormMinigame) {
            window.startCoverageDecisionFormMinigame(sprite);
        } else {
            window.gameAlert('Coverage Decision Form unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle ESD pushbutton by object-type interaction
    if (sprite.scenarioData.type === 'emergency-button') {
        console.log('ESD pushbutton interaction:', sprite.scenarioData);

        if (window.startEsdPushbuttonMinigame) {
            window.startEsdPushbuttonMinigame(sprite);
        } else {
            window.gameAlert('ESD minigame unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle alarm panel by object-type interaction
    if (sprite.scenarioData.type === 'alarm_panel') {
        console.log('Alarm panel interaction:', sprite.scenarioData);

        if (window.startAlarmPanelMinigame) {
            window.startAlarmPanelMinigame(sprite, sprite.scenarioData.type || 'object', () => {});
        } else {
            window.gameAlert('Alarm panel minigame unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle network architecture diagram by object-type interaction
    if (sprite.scenarioData.type === 'network_architecture') {
        console.log('Network architecture interaction:', sprite.scenarioData);

        if (window.startNetworkArchitectureMinigame) {
            window.startNetworkArchitectureMinigame(sprite.scenarioData.minigameData || sprite.scenarioData, {
                onComplete: () => {}
            });
        } else {
            window.gameAlert('Network architecture minigame unavailable.', 'error', 'Error', 3000);
        }
        return;
    }

    // Handle the Lockpick Set - pick it up if takeable, or use it if in inventory
    if (sprite.scenarioData.type === "lockpick" || sprite.scenarioData.type === "lockpickset") {
        // If it's in inventory (marked as non-takeable), just acknowledge it
        if (!sprite.scenarioData.takeable) {
            console.log('LOCKPICK ALREADY IN INVENTORY');
            window.gameAlert(`Used to pick pin tumbler locks.`, 'info', `${sprite.scenarioData.name}.`, 3000);
            return;
        }
        
        // Otherwise, try to pick it up and add to inventory
        console.log('LOCKPICK SET ADDED TO INVENTORY');
        playUISound('item');
        Promise.resolve(addToInventory(sprite)).then(res => {
            if (res?.bag) return; // the bag's own message says it
            window.gameAlert(`${sprite.scenarioData.name} added to inventory. You can now use it to pick locks.`, 'success', 'Item Acquired', 5000);
        });
        return;
    }
    
    // Handle biometric scanner interaction
    if (sprite.scenarioData.biometricType === 'fingerprint') {
        handleBiometricScan(sprite);
        return;
    }
    
    // Check for fingerprint collection possibility. "Use normally" in the dusting panel sets
    // _bypassFingerprintOnce so the object's ordinary interaction (its text, files, contents) runs once.
    const bypassPrint = sprite._bypassFingerprintOnce === true;
    if (bypassPrint) sprite._bypassFingerprintOnce = false;
    if (sprite.scenarioData.hasFingerprint && !bypassPrint) {
        // Check if player has fingerprint kit
        const hasKit = window.inventory.items.some(item => 
            item && item.scenarioData && 
            item.scenarioData.type === 'fingerprint_kit'
        );
        
        if (hasKit) {
            // Returns null (fall through) once the surface has given an excellent lift
            const started = collectFingerprint(sprite);
            if (started) {
                return; // The dusting minigame is open
            }
        } else if (!sprite._fingerprintHintShown) {
            // No kit: carry on with the normal interaction, and say once that prints are here
            sprite._fingerprintHintShown = true;
            window.gameAlert("There are prints on this. A fingerprint kit could lift them.", 'info', 'Fingerprints', 4000);
        }
    }
    
    // Skip range check for inventory items
    const isInventoryItem = window.inventory && window.inventory.items.includes(sprite);
    // A container click already ran onRead/onPickup (container-minigame.js handleInteractiveItem)
    const readApplied = sprite?._readApplied === true;
    if (!isInventoryItem) {
        // Check if player is in range
        const player = window.player;
        if (!player) return;
        
        // Measure distance with direction-based offset
        const distanceSq = getInteractionDistance(player, reachX(sprite, player.x), reachYSeated(sprite, player, window.seating?.currentSeat?.()));
        
        if (distanceSq > INTERACTION_RANGE_SQ) {
            console.log('INTERACTION_OUT_OF_RANGE', { 
                objectName: sprite.name,
                objectId: sprite.objectId,
                distance: Math.sqrt(distanceSq),
                maxRange: Math.sqrt(INTERACTION_RANGE_SQ)
            });
            return;
        }
        // In range but on the far side of a wall (interaction-walls.js)
        if (!interactionLineClear(player, sprite)) {
            console.log('INTERACTION_BLOCKED_BY_WALL', { objectName: sprite.name, objectId: sprite.objectId || sprite.npcId });
            return;
        }
    }
    
    const data = sprite.scenarioData;

    // Optional stage gate: any object whose minigameData sets `requiresGlobal` stays locked until
    // that global is true (mirrors the minigame-starter gate above, for containers and other
    // objects that dispatch here). Inert for any object that does not set it. (The SE lab's remote
    // desktop no longer uses it: sofia_remote is a declared grant handed over by a timer.)
    {
        const gate = data.minigameData && data.minigameData.requiresGlobal;
        if (typeof gate === 'string' && gate &&
            !(window.gameState && window.gameState.globalVariables && window.gameState.globalVariables[gate] === true)) {
            const msg = (data.minigameData && data.minigameData.lockedMessage) || 'This is not available yet.';
            window.gameAlert(msg, 'info', data.name || 'Locked', 3500);
            return;
        }
    }

    // Flag lock opened by a flag-station reward elsewhere: say where, rather than
    // opening a prompt that would reject every flag typed into it
    if (isRemoteFlagLock(data)) {
        playUISound('reject');
        window.gameAlert(remoteFlagLockMessage(data), 'info', data.name || 'Locked', 6000);
        return;
    }

    // Flag-locked items: submit a flag to unlock, validated server-side via /unlock endpoint
    if (data.locked === true && data.lockType === 'flag') {
        window.MinigameFramework.startMinigame('flag-station', null, {
            mode: 'lock',
            objectId: data.id,
            lockable: sprite,
            type: 'item',
            title: `Unlock: ${data.name}`,
            onComplete: (success, result) => {
                if (success) {
                    window.unlockTarget?.(sprite, 'item', sprite.layer, result?.serverResponse);
                }
            }
        });
        return;
    }

    // Handle container items (suitcase, briefcase, bags, bins, etc.) - check BEFORE lock check
    // hasContents: the server strips a locked container's contents and marks it instead.
    // A habit NPC's USB stick in the world (dropped by a knock-out) is takeable, unlocked and
    // marked hasContents with no files: the server serves them only to a player who holds it,
    // so it is picked up below and opened from the inventory (USB habit review R2, B1).
    const pocketStickInWorld = !isInventoryItem && data.type === 'usb' && data.takeable === true &&
        data.hasContents === true && data.locked !== true && !Array.isArray(data.contents);
    // A locked droppable the player put down (a carried briefcase with a lock, S8c R1 playtest 13c) is
    // taken first, like the stick above, and opened from the tray ("Unlock"): a click on the floor copy
    // must not open its pad where it lies. Only a droppable that is locked; every other container is as before.
    const droppedLockedInWorld = !isInventoryItem && data.droppable === true && data.takeable === true && data.locked === true;
    // The player's own laptop (laptopDesktop, laptop-apps.js) opens straight to its desktop. The lock
    // system reads a missing `locked` as locked and would ask for a key; its app list came with the
    // item, and each app makes its own server checks.
    if (isInventoryItem && data.laptopDesktop === true && data.locked !== true && Array.isArray(data.contents)) {
        handleContainerInteraction(sprite);
        return;
    }
    if (!pocketStickInWorld && !droppedLockedInWorld && opensAsContainer(data)) {
        console.log('CONTAINER ITEM INTERACTION', data);

        // SECURITY: Always validate with server
        // Client cannot be trusted to determine lock state
        // The unlock system will handle both locked and unlocked containers via server validation
        console.log('Validating container access with server...');
        handleUnlock(sprite, 'item');
        return;
    }
    
    // Check if item is locked (non-container items)
    if (data.locked === true && !droppedLockedInWorld) {
        console.log('ITEM LOCKED', data);
        handleUnlock(sprite, 'item');
        return;
    }

    // SE mail terminal: opens the mail client on the device's accounts. Placed
    // after the generic lock check (and beside the phone branch) so an object
    // lock on a terminal is honoured before the overlay opens (00 S14, 01 §5, P1-F).
    if (data.type === 'mail_terminal') {
        startRegisteredMinigame('mail_terminal', sprite);
        return;
    }

    const { observations: resolvedObservations, text: resolvedText } = examineTextFor(sprite);

    // A fixed text read in place that never goes to the Notepad on its own (a card with
    // addToNotes false, or any fixed text file: the reader adds a note only on request): record
    // its id for the server (state-sync wifiCardsSeen), which lists a Wi-Fi key on it as found
    // only once it is read. Before every branch that returns, the text file reader's included.
    recordWifiCardSeen(data, resolvedText);

    // Toast body: the observation, then the text on its own line. The toast title is the name.
    let message = '';
    if (resolvedObservations) {
        message += `${resolvedObservations}\n`;
    }
    
    // SE pretext call (06 N5, 00 S10): a desk phone carrying a callId opens
    // pretext-prep. Placed ABOVE the phone gate below, which admits only a phone
    // with text/voice/npcIds, so a desk phone with just a callId would never
    // reach a branch placed inside it (an engine change, 00 §11). The lockout is
    // checked inside startPretextCall, before the pretext card opens.
    // The phone schema stores callId under minigameData. A top-level callId is
    // still accepted. This is the branch P4-D placed.
    const phoneCallId = data.minigameData?.callId || data.callId;
    if (data.type === 'phone' && phoneCallId) {
        startPretextCall(phoneCallId, { channel: 'phone', app: data.app || null });
        return;
    }

    // For phone type objects, use phone-chat with runtime conversion or direct NPC access
    if (data.type === 'phone' && (data.text || data.voice || data.npcIds)) {
        console.log('Phone object detected:', { type: data.type, text: data.text, voice: data.voice, npcIds: data.npcIds });

        // SE lockout on the phone channel (00 §8, S10): refuse before opening
        // phone-chat when any listed NPC is a locked-out social character.
        // A DM app (an `app` block) lists several contacts: one locked-out contact must not
        // shut the whole app, so a judged contact is refused from the list instead.
        if (window.socialInfluence && Array.isArray(data.npcIds) && !data.app) {
            for (const nid of data.npcIds) { if (socialChannelLocked(nid, 'phone')) return; }
        }

        // Check if phone-chat system is available
        if (window.MinigameFramework && window.npcManager) {
            const phoneId = data.phoneId || 'default_phone';

            // Check if phone has already been converted or has npcIds
            if (data.npcIds && data.npcIds.length > 0) {
                console.log('Phone has npcIds, opening phone-chat directly', { npcIds: data.npcIds });
                // Phone already has NPCs, open directly
                const go = () => window.MinigameFramework.startMinigame('phone-chat', null, {
                    phoneId: phoneId,
                    npcIds: data.npcIds,
                    title: data.name || 'Phone',
                    app: data.app,
                    theme: window.npcManager.getNPC(data.npcIds[0])?.phoneTheme
                });
                // The phone pose shows a moment before the phone opens (systems/player-poses.js)
                if (window.playerPoses?.openWithPhoneLead) window.playerPoses.openWithPhoneLead(go); else go();
                return;
            }
            
            // Need to convert simple message - import the converter
            import('../utils/phone-message-converter.js').then(module => {
                const PhoneMessageConverter = module.default;
                
                // Convert simple message to virtual NPC
                const npcId = PhoneMessageConverter.convertAndRegister(data, window.npcManager);
                
                if (npcId) {
                    // Update phone object to reference the NPC
                    data.phoneId = phoneId;
                    data.npcIds = [npcId];
                    
                    // Open phone-chat with converted NPC
                    const go = () => window.MinigameFramework.startMinigame('phone-chat', null, {
                        phoneId: phoneId,
                        title: data.name || 'Phone',
                        theme: data.theme
                    });
                    if (window.playerPoses?.openWithPhoneLead) window.playerPoses.openWithPhoneLead(go); else go();
                } else {
                    console.error('Failed to convert phone object to virtual NPC');
                }
            }).catch(error => {
                console.error('Failed to load PhoneMessageConverter:', error);
            });
            
            return; // Exit early
        } else {
            console.warn('Phone-chat system not available (MinigameFramework or npcManager missing)');
        }
    }
    
    // For text_file type objects, use the text file minigame
    if (data.type === 'text_file' && resolvedText) {
        console.log('Text file object detected:', { type: data.type, name: data.name, text: resolvedText });

        // Fire onRead.setVariable, or onPickup when there is no onRead (as notes do).
        // A takeable file is also taken below, so onPickup is its pickup action.
        const readAction = data.onRead || data.onPickup;
        if (!readApplied && readAction?.setVariable && window.gameState?.globalVariables) {
            // Every key is written before any is announced: jsonb sorts the keys, so a row
            // on one key must already see the others.
            const announce = [];
            Object.entries(readAction.setVariable).forEach(([varName, value]) => {
                const oldValue = window.gameState.globalVariables[varName];
                window.gameState.globalVariables[varName] = value;
                console.log(`📖 onRead.setVariable: ${varName} = ${value}`);
                if (window.npcConversationStateManager) {
                    window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
                }
                if (window.eventDispatcher) {
                    announce.push({ name: varName, value, oldValue });
                }
            });
            // A key a listener has since changed is skipped: that write announced itself.
            announce.forEach(data => {
                if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
            });
        }

        // Start the text file minigame
        if (window.MinigameFramework) {
            // Initialize the framework if not already done
            if (!window.MinigameFramework.mainGameScene && window.game) {
                window.MinigameFramework.init(window.game);
            }

            const minigameParams = {
                title: `Text File - ${data.name || 'Unknown File'}`,
                fileName: data.name || 'Unknown File',
                itemId: data.id || null,
                fileContent: resolvedText,
                fileType: data.fileType || 'text',
                observations: resolvedObservations,
                lockable: sprite,
                // The paging session's key for this file, when a container opened it
                pagerKey: sprite.pagerKey || null,
                // The container's per-open token for this click (a file with no id)
                readerToken: sprite.readerToken || null,
                source: data.source || 'Unknown Source',
                onComplete: (success, result) => {
                    console.log('Text file minigame completed:', success, result);
                }
            };

            window.MinigameFramework.startMinigame('text-file', null, minigameParams);

            // A takeable text file in the world goes into the inventory when first read,
            // like notes do. addToInventory registers it with the server, removes the
            // sprite from the room and emits item_picked_up (collect_items tasks count it).
            // Clearing takeable first stops a second click re-taking it.
            if (data.takeable) {
                data.takeable = false;
                Promise.resolve(addToInventory(sprite)).then(res => {
                    // Server refused or network failed: let the player try again
                    if (res && res.ok === false) data.takeable = true;
                    // Shown once the reader closes (notifications.js holds it)
                    window.announcePickup?.(sprite, res);
                });
            }
            return; // Exit early since minigame handles the interaction
        }
    }
    
    // Fixed things you read in place (signs, boards, plaques, device panels):
    // "readDisplay": "gameDisplay" shows the text in a modal instead of opening it as a
    // notebook page. A copy is still saved to notes unless "addToNotes": false (use that
    // for flavour, or for live displays whose text changes with textVariants).
    // Without readDisplay, long readable text opens in the same modal (isLongToastText) rather
    // than the 5 s toast; "readDisplay": "toast" keeps the toast whatever the length.
    let readInPlace = false;
    // An item filed in a holder (storeIn, the capture log: engine plan section 6) is in the
    // holder, never also in the Notepad, whatever addToNotes says.
    const filedInHolder = typeof data.storeIn === 'string' && data.storeIn.trim() !== '';
    if (data.readable && resolvedText && data.readDisplay === 'gameDisplay') {
        readInPlace = true;
        if (data.addToNotes !== false && !filedInHolder && window.addNote) {
            const addedNote = window.addNote(data.name, resolvedText, data.important || false, data.noticeStyle);
            if (addedNote && data.noObservations === true) addedNote.noObservations = true;
            window.keepNoteMentions?.(addedNote, data);
            // addNote returns the existing note on a re-read (marked read): toast only a new note.
            // Taken from a container, the return on close announces it (returnToContainerAfterNotes),
            // as it does for the notes reader, so it is not announced twice
            if (addedNote && addedNote.read !== true && !window.pendingContainerReturn) {
                // The viewer opens a moment later (readInPlace, below). Say so first, so the toast
                // is held for it and drawn once on close. Raised blind, it was drawn, pulled back
                // when the viewer opened and drawn again on close: two "Note Added" toasts for
                // one read (sis02 NIS Notification Form).
                if (window.gameDisplay) window.expectPanelWithin?.(1000);
                window.announceNoteAdded?.(data.name);
            }
        }
    } else if (data.readable && resolvedText) {
        // (toastObs returns null for both 'identical' and 'no observation', so compare directly)
        if (!sameToastText(resolvedObservations, resolvedText)) message += `${resolvedText}\n`;

        // All notes-family items (notes, notes2, notes3, ...) use the notes minigame.
        // They go to notepad (autoAddToNotes in the minigame), never to inventory UI.
        // We still call addToInventory so the server registers the collection —
        // inventory.js skips the UI slot for notes types but still does the server POST,
        // which allows validate_collection on the server to count them correctly.
        if (/^notes\d*$/.test(data.type) && resolvedText) {
            // Process onRead.setVariable for notes items (e.g. whiteboard_cipher_seen)
            // Also accept onPickup.setVariable as a fallback (defensive — onRead is canonical)
            const notesReadAction = data.onRead || data.onPickup;
            if (!readApplied && notesReadAction?.setVariable && window.gameState?.globalVariables) {
                // Every key is written before any is announced: jsonb sorts the keys, so a row
                // on one key must already see the others.
                const announce = [];
                Object.entries(notesReadAction.setVariable).forEach(([varName, value]) => {
                    const oldValue = window.gameState.globalVariables[varName];
                    window.gameState.globalVariables[varName] = value;
                    if (window.npcConversationStateManager) {
                        window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
                    }
                    if (window.eventDispatcher) {
                        announce.push({ name: varName, value, oldValue });
                    }
                });
                // A key a listener has since changed is skipped: that write announced itself.
                announce.forEach(data => {
                    if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
                });
            }

            // A kept note (addToNotes:false, taken or held) is a tray item: its page opens as a filed
            // page, not a Notepad entry, and taking it says "Picked up" once
            const keptNote = data.addToNotes === false && (data.takeable || isInventoryItem);
            if (data.takeable) {
                const takeableBefore = sprite.scenarioData.takeable;
                sprite.scenarioData.takeable = false; // Prevent re-firing
                // Store it on the server first; the pickup sound and item_picked_up follow only
                // when the add succeeded, and a failed add makes the note takeable again. Not
                // awaited: the reader opens at once. (UI slot skipped in inventory.js.)
                // A harness that stubs inventory.js without the helper keeps the bare add.
                Promise.resolve((inventoryModule.takeNoteAndAnnounce || addToInventory)(sprite, takeableBefore))
                    .then(res => { if (keptNote) window.announcePickup?.(sprite, res); })
                    .catch(err => console.warn('[Interaction] note take failed:', err));
            }
            // A note on a PC's desktop or share (the container hands its frame on as pcScreen)
            // opens in the text-file reader inside that PC's monitor frame, as a text file there
            // does (UX slice 2c R4 m5). It does what the notes viewer did: the Notepad copy (not
            // for a filed or kept note), and its close spends the container's return, which takes
            // the note. onRead and the take above are unchanged.
            if (sprite.pcScreen && window.MinigameFramework) {
                openNoteInPcMonitor(sprite, data, resolvedText, resolvedObservations, !(filedInHolder || keptNote));
                return;
            }
            if (window.startNotesMinigame) {
                // A filed item opens the same page but is not added to the Notepad.
                if (filedInHolder || keptNote) window.startNotesMinigame(sprite, resolvedText, resolvedObservations, null, false, false);
                else window.startNotesMinigame(sprite, resolvedText, resolvedObservations);
                return;
            }
        }

        // Add readable text as a note (fallback for non-notes readable objects)
        // Skip notepad items since they're handled specially, and items filed in a holder
        if (resolvedText.trim().length > 0 && data.type !== 'notepad' && !filedInHolder) {
            const addedNote = window.addNote(data.name, resolvedText, data.important || false, data.noticeStyle);
            if (addedNote && data.noObservations === true) addedNote.noObservations = true;
            window.keepNoteMentions?.(addedNote, data);
            // addNote returns the existing note on a re-read (marked read): toast only a new note
            if (addedNote && addedNote.read !== true) {
                // This object opens the viewer below (observationDisplay "gameDisplay", or text too
                // long for the toast). Say so first so the toast is held for it and drawn once on
                // close, not drawn, pulled back and redrawn (as readDisplay gameDisplay, above).
                const displayMode = data.observationDisplay || data.onInteract?.display;
                const opensViewer = displayMode === 'gameDisplay' ||
                    (data.readDisplay !== 'toast' && isLongToastText(toastObs(resolvedObservations, resolvedText), resolvedText));
                if (opensViewer && window.gameDisplay) window.expectPanelWithin?.(1000);
                window.announceNoteAdded?.(data.name);
            }
        }
    }
    
    // Something already held (a single key keeps takeable: true in its inventory copy)
    // has nothing to pick up: show it instead of re-running pickup's "Already in inventory".
    if (data.takeable && isInventoryItem) {
        if (startExamine(sprite, { observations: resolvedObservations, text: resolvedText })) return;
    }

    if (data.takeable) {
        // Always attempt to add to inventory - addToInventory() handles duplicates
        // and will remove from environment + show notification even if already in inventory
        console.log('ATTEMPTING TO ADD TAKEABLE ITEM', { 
            type: data.type, 
            name: data.name,
            identifier: createItemIdentifier(sprite.scenarioData)
        });
        // A notes-family item taken from a container (a gameDisplay note) is announced by
        // takeNoteAndAnnounce once the server has stored it: no sound before the answer, and
        // it is counted even if the return on close is replaced
        const fromContainerNote = !!window.pendingContainerReturn && /^notes\d*$/.test(data.type || '')
            && typeof inventoryModule.takeNoteAndAnnounce === 'function';
        if (!fromContainerNote) playUISound('item');
        // KNOWN BUG, deliberately left as-is: addToInventory is async, so this
        // holds a Promise, which is always truthy -- the early return below has
        // never once fired. Awaiting it would need handleObjectInteraction to
        // become async, which changes what every caller gets back, and would
        // make the early return start firing for the first time and suppress
        // observation rendering that players currently see. That is a
        // behavioural change to the pickup path and wants a playtest behind it,
        // not a blind edit. Fixing it is tracked separately from the giveItem
        // item-loss fix that changed addToInventory's return contract.
        const added = fromContainerNote
            ? inventoryModule.takeNoteAndAnnounce(sprite, data.takeable)
            : addToInventory(sprite);
        // Every pickup says so ("Picked up <name>"), not only the few types with a
        // toast of their own (inventory.js announcePickup)
        Promise.resolve(added).then(res => {
            // A wearable taken for the first time asks once whether to put it on now
            // (UX slice 4, q91); it is put on, taken off, dropped and examined from the tray.
            // That offer opens "Taken: <name>.", so it is the take's announcement and no
            // "Picked up" toast is shown beside it (UX slice 4 R1 m6)
            const offered = res?.ok && res.reason === 'added' && data.wearable;
            const held = offered && typeof window.wearables?.offerSkipReason === 'function'
                ? (window.inventory?.items || []).find(i => i?.scenarioData?.id === data.id) : null;
            if (!(held && window.wearables.offerSkipReason(held) === null)) {
                window.announcePickup?.(sprite, res);
            }
            if (offered) {
                window.wearables?.offerAfterTake?.(data.id)?.catch?.(e => console.warn('[Interaction] wear offer failed:', e));
            }
        });

        // Only show the observation notification if item was NOT added (duplicate)
        // because addToInventory() already shows its own notification
        if (!added) {
            // Item was already in inventory, notification was shown by addToInventory
            return;
        }
    }
    
    // onInteract: DEPRECATED - use triggerOnInteract + observationDisplay instead
    // Legacy handler for simple variable setting and display mode control
    // Falls through to render observation and fire onRead
    if (data.onInteract) {
        console.warn('[Interaction] onInteract is DEPRECATED - use triggerOnInteract + observationDisplay instead:', data.name);
        const applyOnInteract = () => {
            if (data.onInteract.setVariable && window.gameState?.globalVariables) {
                // Every key is written before any is announced: jsonb sorts the keys, so a row
                // on one key must already see the others.
                const announce = [];
                Object.entries(data.onInteract.setVariable).forEach(([varName, value]) => {
                    const oldValue = window.gameState.globalVariables[varName];
                    window.gameState.globalVariables[varName] = value;
                    if (window.npcConversationStateManager) {
                        window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
                    }
                    if (window.eventDispatcher) {
                        announce.push({ name: varName, value, oldValue });
                    }
                });
                // A key a listener has since changed is skipped: that write announced itself.
                announce.forEach(data => {
                    if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
                });
            }
            if (Array.isArray(data.onInteract.actions)) {
                applyActions(data.onInteract.actions, { source: 'object_interact' });
            }
        };

        const showObservation = () => {
            if (!data.takeable || (data.observations && !data.takeable)) {
                const displayMode = data.onInteract.display;
                if (displayMode === 'gameDisplay' && window.gameDisplay) {
                    // Same layout as the fixed branch below: title once, <em> observation, then the text
                    const { body, title } = gameDisplayParts(data, sprite, resolvedObservations,
                        data.readable ? resolvedText : null);
                    window.gameDisplay(body, title, observationDisplayOptions(data, sprite));
                } else if (message.trim()) {
                    window.gameAlert(message.trim(), 'info', data.name, 5000);
                }
            }
        };

        if (data.onInteract.confirmationText && window.gameConfirm) {
            // The confirm has no X (UX q99): name both buttons when the author does.
            const named = (v, fallback) => (typeof v === 'string' && v.trim() ? v : fallback);
            window.gameConfirm(data.onInteract.confirmationText,
                named(data.onInteract.confirmLabel, 'Confirm'),
                named(data.onInteract.cancelLabel, 'Cancel')).then(confirmed => {
                if (confirmed) { applyOnInteract(); showObservation(); }
            });
            return;
        } else {
            applyOnInteract();
        }
        // No return — fall through to onRead and then showObservation below
    }

    // onRead: generic handler for any item type not already handled by a dedicated branch
    if (!readApplied && data.onRead?.setVariable && window.gameState?.globalVariables) {
        // Every key is written before any is announced: jsonb sorts the keys, so a row
        // on one key must already see the others.
        const announce = [];
        Object.entries(data.onRead.setVariable).forEach(([varName, value]) => {
            const oldValue = window.gameState.globalVariables[varName];
            window.gameState.globalVariables[varName] = value;
            if (window.npcConversationStateManager) {
                window.npcConversationStateManager.broadcastGlobalVariableChange(varName, value, null);
            }
            if (window.eventDispatcher) {
                announce.push({ name: varName, value, oldValue });
            }
        });
        // A key a listener has since changed is skipped: that write announced itself.
        announce.forEach(data => {
            if (Object.is(window.gameState.globalVariables[data.name], data.value)) window.eventDispatcher?.emit(`global_variable_changed:${data.name}`, data);
        });
    }

    if (readInPlace && window.gameDisplay) {
        // Dash display on the text, then the shared five-character escape: gameDisplay's
        // html mode inserts the result as given
        const { body, title } = gameDisplayParts(data, sprite, resolvedObservations, resolvedText);
        // Built as HTML on purpose (the <em>), every author piece escaped once in the helper
        // A viewer opened over a container (a note taken from a safe with readDisplay
        // "gameDisplay") hands back to it on close, as the notes reader does. Without this the
        // container's pendingContainerReturn stayed set for good: the take never reached
        // returnToContainerAfterNotes, and anything waiting on the flag blocked.
        const back = window.pendingContainerReturn;
        const arm = back ? (window.containerReturnArm?.() || null) : null;
        const shown = window.gameDisplay(body, title, observationDisplayOptions(data, sprite));
        if (back) {
            Promise.resolve(shown).then(() => {
                if (window.pendingContainerReturn !== back) return; // something else took it over
                window.expectPanelWithin?.(1000);
                setTimeout(() => {
                    if (window.pendingContainerReturn !== back) return;
                    const blocked = typeof window.containerReturnBlocked === 'function'
                        ? window.containerReturnBlocked(arm, true) : null;
                    // Not returning (a hit, another room, a minigame in the way): the take still
                    // happens in returnToContainerAfterNotes, which then clears the flag
                    window.returnToContainerAfterNotes?.({ reopen: !blocked });
                    if (window.pendingContainerReturn === back) window.pendingContainerReturn = null;
                }, 100);
            });
        }
        return;
    }

    // Nothing else to do: an inventory item with no action, or a room object that is
    // only text or observations, opens the examine view (sprite at twice its room size, name, text).
    // Readable text, observationDisplay "gameDisplay", onInteract, keys and takeable
    // room objects keep their own handling (examine.js shouldExamine).
    // A call this click started has the screen: no examine view or toast in front of it.
    if (callStartedByClick && !isInventoryItem) return;
    if (shouldExamine(data, { inInventory: isInventoryItem, resolvedText, resolvedObservations })) {
        if (startExamine(sprite, { observations: resolvedObservations, text: resolvedText })) return;
    }

    // Show observation — use observationDisplay or onInteract.display (deprecated)
    if (!data.takeable || (data.observations && !data.takeable)) {
        const displayMode = data.observationDisplay || data.onInteract?.display;
        if (displayMode === 'gameDisplay' && window.gameDisplay) {
            // Same layout as readDisplay: title once, <em> observation, then the text
            // (the text only for a readable object, as the alert message does)
            const { body, title } = gameDisplayParts(data, sprite, resolvedObservations,
                data.readable ? resolvedText : null);
            window.gameDisplay(body, title, observationDisplayOptions(data, sprite));
        } else if (data.readable && resolvedText && data.readDisplay !== 'toast' && window.gameDisplay &&
                   isLongToastText(toastObs(resolvedObservations, resolvedText), resolvedText)) {
            // Long readable text would be clipped in the 5 s toast: the readDisplay layout instead.
            // The notes copy was already decided by the readable branch above.
            const { body, title } = gameDisplayParts(data, sprite,
                toastObs(resolvedObservations, resolvedText), resolvedText);
            window.gameDisplay(body, title, observationDisplayOptions(data, sprite));
        } else if (message.trim()) {
            // whole: a readable object's text is never cut to the phone's two lines.
            // No authored observation or text: nothing is shown (the name alone is not a description).
            window.gameAlert(message.trim(), 'info', data.name, 5000,
                data.readable && resolvedText ? { whole: true } : undefined);
        }
    }
}

/**
 * A readable note on a PC's screen, in the text-file reader in that PC's monitor frame. The
 * Notepad copy is made here, as the notes viewer made it on open (addReadNoteToNotepad: none on a
 * re-read). `note` tells the reader it shows a note: its Add to Notepad opens the Notepad on that
 * copy (or is hidden when there is none), and noteReturn is the container's return for this
 * click (the note to take), which the reader's close spends however it closes.
 */
function openNoteInPcMonitor(sprite, data, text, observations, toNotepad) {
    let obs = observations || '';
    if (toNotepad) {
        if (typeof window.addReadNoteToNotepad === 'function') {
            // On a re-read, the observation the player kept on their copy, as the viewer shows it
            const kept = window.addReadNoteToNotepad(data, text, obs)?.observation;
            if (typeof kept === 'string') obs = kept;
        } else window.addNote?.(data.name || 'Note', text + (obs ? `\n\nObservation: ${obs}` : ''), data.important || false, data.noticeStyle);
    }
    const back = window.pendingContainerReturn;
    const noteReturn = back && back.itemToTake === data ? back : null;
    if (!window.MinigameFramework.mainGameScene && window.game) window.MinigameFramework.init(window.game);
    window.MinigameFramework.startMinigame('text-file', null, {
        title: `Text File - ${data.name || 'Note'}`,
        fileName: data.name || 'Note',
        itemId: data.id || null,
        fileContent: text,
        fileType: 'text',
        observations: obs,
        lockable: sprite,
        pcScreen: sprite.pcScreen,
        // The paging row of the container this note was opened from comes with it
        pagerKey: noteReturn?.pager?.key || null,
        source: data.source || 'Unknown Source',
        note: { title: data.name || 'Note', toNotepad, noteReturn, notePage: true },
        onComplete: () => {}
    });
}

// Clicks on these go to the unlock system, which opens the container screen
function opensAsContainer(data) {
    return !!(data.type === 'suitcase' || data.type === 'briefcase' || data.type === 'bag1' || data.type === 'bin1' || data.contents || data.hasContents);
}

// Handle container item interactions
function handleContainerInteraction(sprite) {
    const data = sprite.scenarioData;
    console.log('Handling container interaction:', data);
    
    // Check if container has contents. A suspect's unspent break-in (topic clues) opens whatever it
    // holds: its screen carries the "Look for:" picker. A spent one with nothing left says so.
    const breakIn = typeof window.breakInStateOf === 'function' ? window.breakInStateOf(data.id) : null;
    if ((!data.contents || data.contents.length === 0) && breakIn !== 'unspent') {
        // A scenario can say where the contents went (a safe whose notes now sit in the notepad).
        const fallback = breakIn === 'spent' ? `Nothing more in ${data.name}.` : `${data.name} is empty.`;
        const emptyText = typeof data.emptyText === 'string' && data.emptyText.trim() ? data.emptyText : fallback;
        window.gameAlert(emptyText, 'info', 'Empty', 3000);
        return;
    }
    
    // Start the container minigame
    if (window.startContainerMinigame) {
        // A folder opened from a PC desktop arrives with that desktop (handed over at the click, not
        // inferred after the verify), so its own close and its last note come back to it
        window.startContainerMinigame(sprite, data.contents || [], data.takeable, null, null,
            sprite.desktopBackFrom ? { desktopBack: sprite.desktopBackFrom } : null);
    } else {
        console.error('Container minigame not available');
        window.gameAlert('Container minigame not available', 'error', 'Error', 3000);
    }
}

// Try to interact with the nearest interactable object within range.
// Cone priority: items inside the player's facing cone are preferred over items outside it.
// If the best candidate is outside the cone the player turns to face it before interacting,
// so every highlighted (in-range) item is always reachable with E.
export function tryInteractWithNearest() {
    const player = window.player;
    if (!player) return;

    const px = player.x;
    const py = player.y;
    const ANGLE_TOLERANCE = 70; // used to decide whether to turn before interacting

    // Score = angular closeness (primary) + distance (tiebreaker), no hard cone cutoff. The scoring is
    // interaction-reach.js pickInteractable, which the E label (ui/info-label.js) calls too, so it names what E acts on.
    const best = pickInteractable(player, { rooms, range: INTERACTION_RANGE, rangeSq: INTERACTION_RANGE_SQ, npcReachDistSq, lineClear: interactionLineClear });

    // Mythos armed: E casts at a device in reach, or at a person where the mission allows (systems/mythos-cast.js)
    if (window.mythosCast?.interact?.(best, { inReach: (o) => isObjectInInteractionRange(o), personInReach: (n) => isObjectInInteractionRange(n, undefined, undefined, { chosen: true }) })) return;

    if (!best) {
        if (window.seating?.currentSeat?.()) { window.seating.standUp(); return; } // nothing else in reach: E stands up
        // A knocked-out person in talk reach: her koLine if she has one, else "Out cold." (combat-input.js)
        const downed = Object.values(rooms).flatMap(r => r?.npcSprites || [])
            .find(s => s.visible !== false && s.active !== false && window.npcHostileSystem?.isNPCKO?.(s.npcId) && isObjectInInteractionRange(s, undefined, undefined, { chosen: true }));
        const fighting = window.roomHasActiveHostile?.() || window.playerInCombat?.();
        if (downed && !fighting && !window.sayDownedLine?.([downed], () => true)) window.sayOutCold?.(downed);
        return;
    }

    // If the best item is not roughly in the facing direction, turn toward it before interacting
    let angle = Math.atan2(best.objY - best.fromY, best.objX - best.fromX) * 180 / Math.PI;
    angle = (angle + 360) % 360;
    let diff = Math.abs(directionAngle(player.direction || 'down') - angle);
    if (diff > 180) diff = 360 - diff;
    if (diff > ANGLE_TOLERANCE) {
        // facePlayerToward aims from the sprite centre: shift the point by the same offset the angle was taken with
        facePlayerToward(best.objX + (px - best.fromX), best.objY + (py - best.fromY));
    }

    // Notify tutorial
    if (window.getTutorialManager) {
        window.getTutorialManager().notifyPlayerInteracted();
    }

    if (best.kind === 'door') handleDoorInteraction(best.target);
    else if (best.kind === 'npc') tryInteractWithNPC(best.target);
    else handleObjectInteraction(best.target);
}

// Handle NPC interaction by sprite reference. `chosen`: she was tapped or picked herself (seatedNpcReachDistSq)
export function tryInteractWithNPC(npcSprite, { chosen = false } = {}) {
    if (!npcSprite || !npcSprite._isNPC) {
        return false;
    }

    const player = window.player;
    if (!player) {
        return false;
    }

    // A person walking out (systems/npc-walk.js) is leaving: no talk, and no claim of one (a hostile one still gets the toast below). Every caller is the
    // player's own tap, pick or E (game.js, this file, the bench wrapper), so no scripted start is affected.
    if (npcSprite.npcId && !window.npcHostileSystem?.isNPCHostile?.(npcSprite.npcId) && window.npcBehaviorManager?.isWalkingOut?.(npcSprite.npcId)) return false;

    // Check if NPC is within interaction range of the player
    const distanceSq = seatedNpcReachDistSq(player, npcSprite, npcReachDistSq(player, npcSprite, getInteractionDistance(player, npcSprite.x, npcSprite.y)), { chosen });
    const distance = Math.sqrt(distanceSq);

    // Only interact if within range, with no wall between
    if (distance <= INTERACTION_RANGE && interactionLineClear(player, npcSprite)) {
        // A hostile NPC: no conversation, and no punch either (a tap or E never strikes; the punch
        // button, F and right-click do). Say why, and count the tap as handled.
        const npcId = npcSprite.npcId;
        if (npcId && window.npcHostileSystem && window.npcHostileSystem.isNPCHostile(npcId)) {
            showPastTalkingToast(npcId); // 7.1i: say why there's no conversation
            return true;
        }

        // Room preload S3b: no talk in a room the server has not confirmed yet (never true with preload off).
        // Below the hostile toast on purpose: a fight is never held up by the handshake.
        if (window.firstEntry?.blocksSprite?.(npcSprite)) return false;

        // Normal NPC interaction (conversation)
        handleObjectInteraction(npcSprite);
        return true; // Interaction successful
    }

    // Out of range - caller should handle movement
    return false;
}

// Simple range check for click-based interactions (no direction offset).
// Returns true if the given sprite is within INTERACTION_RANGE of the player centre
// and no wall stands between them (so a click through a wall walks there instead).
// `from` is any player-like { x, y, body: { center, halfHeight } } (a stand point the overlap walk
// is judging, overlap plan 4.1) and `range` a stricter reach; one argument means the player now.
// `chosen`: a seated person tapped herself (seatedNpcReachDistSq).
export function isObjectInInteractionRange(sprite, from = undefined, range = INTERACTION_RANGE, { chosen = false } = {}) {
    const player = from ?? window.player;
    if (!player || !sprite) return false;
    const dx = reachX(sprite, player.x) - player.x;
    // a tall wall-mounted object: its nearest part; the desk PC a seated player faces: its footprint
    const dy = reachYSeated(sprite, player, player === window.player ? window.seating?.currentSeat?.() : null) - player.y;
    const distSq = dx * dx + dy * dy;
    if ((sprite._isNPC ? seatedNpcReachDistSq(player, sprite, npcReachDistSq(player, sprite, distSq), { chosen }) : distSq) > range * range) return false;
    return interactionLineClear(player, sprite);
}

// Export for global access
window.checkObjectInteractions = checkObjectInteractions;
window.clearObjectHighlight = clearHighlight; // npc-needs.js reaches it through window (no static import)
window.handleObjectInteraction = handleObjectInteraction;
window.showPastTalkingToast = showPastTalkingToast; // game.js: a tap on a far hostile says why, without walking
window.examineHeldItem = examineHeldItem;
window.handleContainerInteraction = handleContainerInteraction;
window.tryInteractWithNearest = tryInteractWithNearest;
window.tryInteractWithNPC = tryInteractWithNPC;
window.isObjectInInteractionRange = isObjectInInteractionRange;
