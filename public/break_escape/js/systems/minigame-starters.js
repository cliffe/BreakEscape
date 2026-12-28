/**
 * MINIGAME STARTERS
 * =================
 * 
 * Functions to initialize and start various minigames (lockpicking, key selection).
 * These are wrappers around the MinigameFramework that handle setup and callbacks.
 */

import { generateKeyCutsForLock, doesKeyMatchLock, PREDEFINED_LOCK_CONFIGS } from './key-lock-system.js';
import KeyCutCalculator from '../utils/key-cut-calculator.js';
import { catchLockpickInView } from './lockpick-catch.js';
import { keypadTitle } from '../utils/lock-titles.js';
import { resolveObjectField } from '../utils/conditional-text.js';
// A namespace import, so a test stub of conditional-text.js that lacks routeInfoOf still links (it then reads as no route info).
import * as conditionalText from '../utils/conditional-text.js';
const routeInfoOf = (data) => conditionalText.routeInfoOf?.(data) ?? '';
const routeInfoBinderOf = (data) => conditionalText.routeInfoBinderOf?.(data) ?? null;
import { socialOverlayParams } from '../minigames/framework/social-overlay.js';
import { startInboxTriageMinigame } from './triage-starter.js';
import { withLockedHint, lockedHintDuration, getLockedHint, lockItemId, refusalOptions } from '../utils/locked-hint.js';
import { rejectionAlert } from '../utils/flag-wording.js';
import { startEpisodeRunner } from './episode-starter.js';
import { writeGlobal } from './global-writer.js';
// Side effects: window.inkMinigameLaunch (ink #trigger_minigame) and window.openMinigameFromMapping
import './ink-minigame-launch.js';
import './mapping-minigame.js';
// The cuts a held key carries into the key minigame. The server gives every key pins (a key that
// opens nothing gets pins that fit no lock). A key with neither cuts nor keyPins, in an online
// game, comes from a server that did not resolve it: it fits nothing rather than deriving
// cuts from whatever lock is open, which would turn a key in a lock it does not open.
// Offline (no gameId) the old derive-from-the-lock behaviour stays.
function keyCutsForMinigame(key, lockable) {
    const d = key.scenarioData || {};
    if (d.cuts) return d.cuts;
    const pins = d.keyPins || key.keyPins;
    if (pins) return KeyCutCalculator.calculateCutDepthsRounded(pins);
    if (window.breakEscapeConfig?.gameId) return [];
    return generateKeyCutsForLock(key, lockable);
}

export { startInboxTriageMinigame, startEpisodeRunner };

// Maps Phaser texture keys to their actual filenames (where key !== filename stem)
const TEXTURE_KEY_TO_FILE = {
    'safe':         'safe1',
    'pc':           'pc1',
    'notes':        'notes1',
    'phone':        'phone1',
    'suitcase':     'suitcase-1',
    'photo':        'picture1',
    'book':         'book1',
    'fingerprint':  'fingerprint_small',
    'spoofing_kit': 'office-misc-headphones',
};

// What the lock screen says about a door whose far side has no sign or name. A room with no name
// is "this room": its id is for the scenario file, not the player.
function doorLeadingOutText(room) {
    return `A door leading out of ${room?.name || 'this room'}`;
}

function resolveObjectImageUrl(textureKey) {
    if (!textureKey) return null;
    const file = TEXTURE_KEY_TO_FILE[textureKey] || textureKey;
    return `/break_escape/assets/objects/${file}.png`;
}

export function startLockpickingMinigame(lockable, scene, difficulty = 'medium', callback, keyPins = null, opts = {}) {
    console.log('🎮 startLockpickingMinigame called with:', {
        keyPinsParam: keyPins,
        difficulty: difficulty,
        lockable: lockable?.name || lockable?.scenarioData?.name || 'unknown',
        hasDoorProperties: !!lockable?.doorProperties,
        hasScenarioData: !!lockable?.scenarioData
    });
    
    // If keyPins not provided as parameter, try to extract from lockable object
    if (!keyPins) {
        if (lockable?.doorProperties?.keyPins || lockable?.doorProperties?.key_pins) {
            keyPins = lockable.doorProperties.keyPins || lockable.doorProperties.key_pins;
            console.log('✓ Extracted keyPins from door properties:', keyPins);
        } else if (lockable?.scenarioData?.keyPins || lockable?.scenarioData?.key_pins) {
            keyPins = lockable.scenarioData.keyPins || lockable.scenarioData.key_pins;
            console.log('✓ Extracted keyPins from scenarioData:', keyPins);
        } else if (lockable?.keyPins || lockable?.key_pins) {
            keyPins = lockable.keyPins || lockable.key_pins;
            console.log('✓ Extracted keyPins from lockable property:', keyPins);
        } else {
            console.warn('⚠ No keyPins found in lockable object - will use random pins');
        }
    } else {
        console.log('✓ Using keyPins passed as parameter:', keyPins);
    }
    
    console.log('🎮 Starting lockpicking minigame with difficulty:', difficulty, 'keyPins:', keyPins);

    
    // Initialize the minigame framework if not already done
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        // Fallback to simple version
        window.gameAlert('Advanced lockpicking unavailable. Using simple pick attempt.', 'warning', 'Lockpicking', 2000);
        
        const success = Math.random() < 0.6; // 60% chance
        setTimeout(() => {
            if (success) {
                window.gameAlert('Successfully picked the lock!', 'success', 'Lock Picked', 2000, { kind: 'feedback', itemId: lockItemId(lockable) });
                callback(true);
            } else {
                // A real failed attempt: the caller (unlock-system.js) shows the one toast
                callback(false, { failed: true });
            }
        }, 1000);
        return;
    }
    
    // Use the advanced minigame framework
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(scene);
    }
    
    // Extract item information from lockable object (handles both items and doors)
    let itemName, itemImage, itemObservations;
    
    // Check if this is a door (has doorProperties) or an item
    if (lockable?.doorProperties) {
        // This is a door - get the connected room name
        const connectedRoomId = lockable.doorProperties.connectedRoom;
        const currentRoomId = lockable.doorProperties.roomId;
        const gameScenario = window.gameScenario;
        const connectedRoom = gameScenario?.rooms?.[connectedRoomId];
        const currentRoom = gameScenario?.rooms?.[currentRoomId];
        const isLocked = lockable.doorProperties.locked;
        
        // Use door_sign if available (player-visible sign on the door)
        const doorSignOrName = connectedRoom?.door_sign || connectedRoom?.name;
        
        // Format item name with locked status
        if (doorSignOrName) {
            // Has door_sign or room name - show it
            itemName = isLocked ? `Locked ${doorSignOrName}` : doorSignOrName;
            itemObservations = `Door to ${doorSignOrName}`;
        } else {
            // No door_sign and undiscovered room - use generic names
            itemName = 'Locked door';
            itemObservations = doorLeadingOutText(currentRoom);
        }
        
        itemImage = '/break_escape/assets/tiles/door.png'; // Use default door image
    } else {
        // This is a regular item - use scenarioData
        itemName = lockable?.scenarioData?.name || lockable?.name || 'Locked Item';
        itemImage = resolveObjectImageUrl(lockable?.texture?.key);
        // observationVariants apply here too (m08 E5)
        itemObservations = resolveObjectField(lockable?.scenarioData, 'observations', '') || '';
    }

    // Start the lockpicking minigame (Phaser version)
    window.MinigameFramework.startMinigame('lockpicking', null, {
        lockable: lockable,
        difficulty: difficulty,
        predefinedPinHeights: keyPins,  // Pass scenario keyPins as predefinedPinHeights
        onWrongKey: opts.onWrongKey,  // a key the lock rejects in key mode (key-operations.js)
        noKeyFits: !!opts.noKeyFits,
        itemName: itemName,
        itemImage: itemImage,
        itemObservations: itemObservations,
        canSwitchToKeyMode: window.inventory.items.some(item => 
            item && item.scenarioData && 
            (item.scenarioData.type === 'key' ||
             (item.scenarioData.type === 'key_ring' && item.scenarioData.allKeys?.length > 0))
        ),
        // Held keys plus a lockpick: "Switch to Key Mode" shows, so the way back to
        // picking must work and pass the same watcher gate as the first pick.
        canSwitchToPickMode: window.inventory.items.some(item =>
            item && item.scenarioData &&
            item.scenarioData.type === 'lockpick'
        ),
        // retry: the switch again, for catchConfirm's "Try it" (the pick opens if nobody sees by then)
        beforeSwitchToPickMode: (retry) => !!catchLockpickInView(lockable, {
            retry,
            beforeEmit: () => {
                const mg = window.MinigameFramework?.currentMinigame;
                if (mg) {
                    mg.gameResult = { caughtLockpicking: true };
                    mg.complete(false);
                }
            }
        }),
        availableKeys: (() => {
            // Collect all available keys for mode switching
            const keys = [];
            
            // Individual keys
            const individualKeys = window.inventory.items.filter(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'key'
            );
            individualKeys.forEach(key => {
                let cuts = key.scenarioData.cuts;
                
                // KEYPIN TO CUT CONVERSION (for available keys):
                // If no cuts but keyPins exists, generate cuts from the lock configuration.
                // keyPins on a key = the lock configuration this key opens (in pixel units: 25-65)
                if (!cuts && (key.scenarioData.keyPins || key.keyPins)) {
                    const lockKeyPins = key.scenarioData.keyPins || key.keyPins;
                    console.log(`Generating cuts from lock keyPins for available key "${key.scenarioData.name}":`, lockKeyPins);
                    
                    // Convert lock pin lengths to key cut depths using utility
                    cuts = KeyCutCalculator.calculateCutDepthsRounded(lockKeyPins);
                    
                    console.log(`Generated cuts for key "${key.scenarioData.name}":`, cuts);
                }
                
                keys.push({
                    id: window.lockRef(key.scenarioData),
                    name: key.scenarioData.name,
                    cuts: cuts || []
                });
            });
            
            // Keys from key ring
            const keyRingItem = window.inventory.items.find(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'key_ring'
            );
            if (keyRingItem && keyRingItem.scenarioData.allKeys) {
                keyRingItem.scenarioData.allKeys.forEach(keyData => {
                    let cuts = keyData.cuts;
                    
                    // KEYPIN TO CUT CONVERSION (for key ring keys):
                    // Convert keyPins to cuts using KeyCutCalculator utility
                    if (!cuts && keyData.keyPins) {
                        const lockKeyPins = keyData.keyPins;
                        console.log(`Generating cuts from lock keyPins for key ring key "${keyData.name}":`, lockKeyPins);
                        cuts = KeyCutCalculator.calculateCutDepthsRounded(lockKeyPins);
                        
                        console.log(`Generated cuts for key ring key "${keyData.name}":`, cuts);
                    }
                    
                    keys.push({
                        id: window.lockRef(keyData),
                        name: keyData.name,
                        cuts: cuts || []
                    });
                });
            }
            
            return keys.length > 0 ? keys : null;
        })(),
        onComplete: (success, result) => {
            if (success) {
                // The player may have switched to key mode and opened it with a key: the
                // minigame reports the method it succeeded with in its result.
                const usedKey = result?.method === 'key';
                console.log(`LOCKPICK SUCCESS (method=${usedKey ? 'key' : 'lockpick'})`);
                // A lock with a second step (its data carries `secondStep`, an object's own or its
                // door's room's) is not open yet: no toast and no container expected
                const gated = !!(lockable?.scenarioData?.secondStep || lockable?.doorProperties?.secondStep
                    || window.gameScenario?.rooms?.[lockable?.doorProperties?.connectedRoom]?.secondStep);
                // The same holds while the server is asked: the callback in unlock-system.js raises the
                // toast on the server's yes, so a refused attempt never says "Unlock Successful"
                // (inline: the tests lift this body as text; same condition as notifyServerUnlock)
                const serverAsked = !!(window.ApiClient || window.APIClient) && !!window.breakEscapeConfig?.gameId;
                if (!gated && !serverAsked) {
                    window.expectContainerAfterUnlock?.(lockable);
                    if (usedKey) {
                        window.gameAlert('Successfully unlocked with the correct key!', 'success', 'Unlock Successful', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                    } else {
                        window.gameAlert('Successfully picked the lock!', 'success', 'Lockpicking', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                    }
                }
                callback(true, { method: usedKey ? 'key' : 'lockpick' });
            } else {
                // The Phaser lockpick game has no failed-attempt state: it only ends
                // unsuccessfully when closed (Close, ×, Esc, or a hit). Closing is not a
                // failure, so no "Failed to pick the lock" toast here or in the caller.
                console.log('LOCKPICK CLOSED');
                callback(false, { cancelled: true });
            }
        }
    });
}

// opts.noPick (E-NP): a warded lock (pickable: false): no "Switch to Lockpicking"
export function startKeySelectionMinigame(lockable, type, playerKeys, requiredKeyId, unlockTargetCallback, opts = {}) {
    console.log('Starting key selection minigame', { playerKeys, requiredKeyId });
    
    // Initialize the minigame framework if not already done
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        // Fallback to simple key selection
        const correctKey = playerKeys.find(key => window.lockRef(key.scenarioData) === requiredKeyId);
        if (correctKey) {
            window.gameAlert(`You used the ${correctKey.scenarioData.name} to unlock the ${type}.`, 'success', 'Unlock Successful', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
            if (unlockTargetCallback) {
                unlockTargetCallback(lockable, type, lockable.layer);
            }
        } else {
            window.gameAlert(withLockedHint('None of your keys work with this lock.', lockable), 'error', 'Wrong Keys', lockedHintDuration(lockable, 4000, 'None of your keys work with this lock.'), { whole: true, ...refusalOptions(lockable) });
        }
        return;
    }
    
    // Use the advanced minigame framework
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    
    // Determine the lock ID for this lockable based on scenario data
    let lockId = null;
    
    // Try to find the lock ID from the scenario data
    if (lockable.scenarioData?.requires) {
        // This is a key lock, find which key it requires
        const requiredKeyId = lockable.scenarioData.requires;
        
        // Find the mapping for this key to get the lock ID
        if (window.keyLockMappings && window.keyLockMappings[requiredKeyId]) {
            lockId = window.keyLockMappings[requiredKeyId].lockId;
            console.log(`Found lock ID "${lockId}" for key "${requiredKeyId}"`);
        }
    }
    
    // Fallback to default lock ID
    if (!lockId) {
        lockId = lockable.scenarioData?.lockId || lockable.id || 'default_lock';
        console.log(`Using fallback lock ID "${lockId}"`);
    }
    
    // Find the key that matches this lock
    const matchingKey = playerKeys.find(key => doesKeyMatchLock(window.lockRef(key.scenarioData), lockId));
    
    let keysToShow = playerKeys;
    if (matchingKey) {
        console.log(`Found matching key "${matchingKey.scenarioData.name}" for lock "${lockId}"`);
        // For now, show all keys so player has to figure out which one works
        // In the future, you could show only the matching key or give hints
    } else {
        console.log(`No matching key found for lock "${lockId}", showing all keys`);
    }
    
    // Convert inventory keys to the format expected by the minigame
    const inventoryKeys = keysToShow.map(key => {
        const cuts = keyCutsForMinigame(key, lockable);
        
        return {
            id: window.lockRef(key.scenarioData),
            name: key.scenarioData.name,
            cuts: cuts,
            pinCount: (cuts.length || key.scenarioData.pinCount || 4), // Use cuts length or default to 4 pins
            matchesLock: doesKeyMatchLock(window.lockRef(key.scenarioData), lockId) // Add flag for matching
        };
    });
    
    // Determine which lock configuration to use for this lockable
    // CHANGED: Now get keyPins from scenario instead of predefined configurations
    let lockConfig = null;
    let scenarioKeyPins = null;
    let scenarioDifficulty = null;
    
    // First, try to get keyPins from the lockable's scenario data
    if (lockable?.doorProperties?.keyPins) {
        // This is a door - get keyPins from door properties
        scenarioKeyPins = lockable.doorProperties.keyPins;
        scenarioDifficulty = lockable.doorProperties.difficulty;
        console.log(`✓ Using keyPins from door properties:`, scenarioKeyPins);
    } else if (lockable?.scenarioData?.keyPins) {
        // This is an item - get keyPins from scenario data
        scenarioKeyPins = lockable.scenarioData.keyPins;
        scenarioDifficulty = lockable.scenarioData.difficulty;
        console.log(`✓ Using keyPins from item scenarioData:`, scenarioKeyPins);
    } else if (lockable?.keyPins) {
        // Fallback: keyPins might be stored directly on the object
        scenarioKeyPins = lockable.keyPins;
        scenarioDifficulty = lockable.difficulty;
        console.log(`✓ Using keyPins from lockable object:`, scenarioKeyPins);
    }
    
    // If we have scenario keyPins, use them to build the lock config
    if (scenarioKeyPins && Array.isArray(scenarioKeyPins)) {
        lockConfig = {
            id: lockId,
            pinCount: scenarioKeyPins.length,
            pinHeights: scenarioKeyPins,
            difficulty: scenarioDifficulty || 'medium'
        };
        console.log(`Created lock configuration from scenario keyPins:`, lockConfig);
    } else {
        // Fallback to predefined configurations if no scenario keyPins found
        if (PREDEFINED_LOCK_CONFIGS[lockId]) {
            lockConfig = PREDEFINED_LOCK_CONFIGS[lockId];
            console.log(`Falling back to predefined lock configuration for ${lockId}:`, lockConfig);
        } else {
            // Final fallback to default configuration
            lockConfig = {
                id: lockId,
                pinCount: 4,
                pinHeights: [30, 28, 32, 29],
                difficulty: 'medium'
            };
            console.log(`Using default lock configuration for ${lockId}:`, lockConfig);
        }
    }
    
    // Extract item information from lockable object (handles both items and doors)
    let itemName, itemImage, itemObservations;
    
    // Check if this is a door (has doorProperties) or an item
    if (lockable?.doorProperties) {
        // This is a door - get the connected room name
        const connectedRoomId = lockable.doorProperties.connectedRoom;
        const currentRoomId = lockable.doorProperties.roomId;
        const gameScenario = window.gameScenario;
        const connectedRoom = gameScenario?.rooms?.[connectedRoomId];
        const currentRoom = gameScenario?.rooms?.[currentRoomId];
        const isLocked = lockable.doorProperties.locked;
        
        // Use door_sign if available (player-visible sign on the door)
        const doorSignOrName = connectedRoom?.door_sign || connectedRoom?.name;
        
        // Format item name with locked status
        if (doorSignOrName) {
            // Has door_sign or room name - show it
            itemName = isLocked ? `${doorSignOrName}` : doorSignOrName;
            itemObservations = `Door to ${doorSignOrName}`;
        } else {
            // No door_sign and undiscovered room - use generic names
            itemName = 'Locked door';
            itemObservations = doorLeadingOutText(currentRoom);
        }
        
        itemImage = '/break_escape/assets/tiles/door.png'; // Use default door image
    } else {
        // This is a regular item - use scenarioData
        itemName = lockable?.scenarioData?.name || lockable?.name || 'Locked Item';
        itemImage = resolveObjectImageUrl(lockable?.texture?.key);
        // observationVariants apply here too (m08 E5)
        itemObservations = resolveObjectField(lockable?.scenarioData, 'observations', '') || '';
    }

    // Start the key selection minigame
    window.MinigameFramework.startMinigame('lockpicking', null, {
        keyMode: true,
        skipStartingKey: true,
        onWrongKey: opts.onWrongKey,  // a key the lock rejects (key-operations.js)
        lockable: lockable,
        lockId: lockId,
        pinCount: lockConfig.pinCount,
        predefinedPinHeights: lockConfig.pinHeights, // Pass the predefined pin heights
        difficulty: lockConfig.difficulty,
        itemName: itemName,
        itemImage: itemImage,
        itemObservations: itemObservations,
        // A lock with no pick: its own lines on the key screen (never the default warded line)
        lockText: opts.noPick ? [opts.wardedMessage, getLockedHint(lockable)]
            .filter(line => typeof line === 'string' && line.trim()) : [],
        // Same predicate as the pick-first path uses for its "Switch to Key Mode": once the
        // player has gone to pick mode they need the way back to the keys.
        canSwitchToKeyMode: window.inventory.items.some(item =>
            item && item.scenarioData &&
            (item.scenarioData.type === 'key' ||
             (item.scenarioData.type === 'key_ring' && item.scenarioData.allKeys?.length > 0))
        ),
        canSwitchToPickMode: !opts.noPick && window.inventory.items.some(item => 
            item && item.scenarioData && 
            item.scenarioData.type === 'lockpick'
        ),
        inventoryKeys: keysToShow,
        requiredKeyId: requiredKeyId,
        // "Switch to Lockpicking" runs the same watcher gate as the direct pick path.
        // Caught: close this minigame quietly, then the NPC's conversation opens.
        // retry: the switch again, for catchConfirm's "Try it" (the pick opens if nobody sees by then)
        beforeSwitchToPickMode: (retry) => !!catchLockpickInView(lockable, {
            retry,
            beforeEmit: () => {
                const mg = window.MinigameFramework?.currentMinigame;
                if (mg) {
                    mg.gameResult = { caughtLockpicking: true };
                    mg.complete(false);
                }
            }
        }),
        onComplete: (success, result) => {
            if (success) {
                // Detect which mode completed the unlock while currentMinigame is still live.
                // keyMode is true  → player used a physical key
                // keyMode is false → player switched to and completed lockpick mode
                const keyMode = window.MinigameFramework?.currentMinigame?.keyMode;
                const unlockMethod = keyMode === false ? 'lockpick' : 'key';
                console.log(`🔓 KEY SELECTION SUCCESS via method='${unlockMethod}' (keyMode=${keyMode})`);
                const successMsg = unlockMethod === 'lockpick'
                    ? 'Successfully picked the lock!'
                    : 'Successfully unlocked with the correct key!';
                // A lock with a second step (its data carries `secondStep`, an object's own or its
                // door's room's) is not open yet: no toast and no container expected
                const gated = !!(lockable?.scenarioData?.secondStep || lockable?.doorProperties?.secondStep
                    || window.gameScenario?.rooms?.[lockable?.doorProperties?.connectedRoom]?.secondStep);
                // Also held while the server is asked: unlockWithServerNotification (unlock-system.js)
                // raises it on the server's yes, so a refused key never says "Unlock Successful"
                // (inline: the tests lift this body as text; same condition as notifyServerUnlock)
                const serverAsked = !!(window.ApiClient || window.APIClient) && !!window.breakEscapeConfig?.gameId;
                if (!gated && !serverAsked) {
                    window.expectContainerAfterUnlock?.(lockable, type);
                    window.gameAlert(successMsg, 'success', 'Unlock Successful', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                }
                // Small delay to ensure minigame cleanup completes before room loading
                if (unlockTargetCallback) {
                    setTimeout(() => {
                        unlockTargetCallback(lockable, type, lockable.layer, unlockMethod);
                    }, 100);
                }
            } else if (result?.caughtLockpicking) {
                console.log('KEY SELECTION CLOSED: caught switching to lockpicking');
            } else {
                console.log('KEY SELECTION FAILED');
                // A wrong key never ends this minigame: it shows "Wrong key!" in the lock and
                // offers the keys again. So a failed completion here is a close (X, Esc, a
                // hit, a conversation starting), never a wrong key: no toast unless the result
                // says wrongKey. A door with a lockedHint adds where the key comes from.
                if (result?.wrongKey === true && !window.minigameClosedByDamage?.()) {
                    window.gameAlert(withLockedHint('The selected key doesn\'t work with this lock.', lockable), 'error', 'Wrong Key', lockedHintDuration(lockable, 4000, 'The selected key doesn\'t work with this lock.'), { whole: true, ...refusalOptions(lockable) });
                }
            }
        }
    });
    
    // Start with key selection using inventory keys
    // Wait for the minigame to be fully initialized and lock configuration to be saved
    setTimeout(() => {
        // The list is always prepared, even when the player has already switched to picking:
        // switching back to keys reads it from originalInventoryKeys.
        const mg = window.MinigameFramework.currentMinigame;
        // Only the minigame this call opened: another lock may be current by now
        if (mg && mg.startWithKeySelection && mg.params?.lockable === lockable) {
            // DEFERRED KEY PREPARATION:
            // Regenerate keys after minigame initialization to ensure lock config is saved
            const updatedInventoryKeys = playerKeys.map(key => {
                const cuts = keyCutsForMinigame(key, lockable);
                        
                return {
                    id: window.lockRef(key.scenarioData),
                    name: key.scenarioData.name,
                    cuts: cuts,
                    pinCount: (cuts.length || key.scenarioData.pinCount || 4)
                };
            });
            
            mg.originalInventoryKeys = updatedInventoryKeys;
            mg.originalCorrectKeyId ??= requiredKeyId;
            // Only open the panel while the player is still in key mode
            if (mg.keyMode) {
                mg.startWithKeySelection(updatedInventoryKeys, requiredKeyId);
            }
        }
    }, 500);
}

export function startPinMinigame(lockable, type, correctPin, callback, options = {}) {
    console.log('Starting PIN minigame for', type, 'with PIN:', correctPin);
    
    // Initialize the minigame framework if not already done
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        // Fallback to simple prompt
        const pinInput = prompt(`Enter PIN code:`);
        if (pinInput === correctPin) {
            console.log('PIN SUCCESS (fallback)');
            window.gameAlert(`Correct PIN! The ${type} is now unlocked.`, 'success', 'PIN Accepted', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
            callback(true);
        } else if (pinInput !== null) {
            console.log('PIN FAIL (fallback)');
            window.gameAlert("Incorrect PIN code.", 'error', 'PIN Rejected', 3000, refusalOptions(lockable));
            callback(false);
        }
        return;
    }
    
    // Use the advanced minigame framework
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    
    // Check if we have a pin-cracker in inventory
    const hasPinCracker = window.inventory.items.some(item => 
        item && item.scenarioData && 
        item.scenarioData.type === 'pin-cracker'
    );
    
    console.log('PIN-CRACKER CHECK:', hasPinCracker);

    // The fingerprint kit adds a Dust action to the pad. Dusting is opt-in: a lock sets dustable: true
    // (the room for a door) and may give dustHint (doors keep both on doorProperties). The server checks its own copy.
    const hasFingerprintKit = window.inventory.items.some(item =>
        item && item.scenarioData && item.scenarioData.type === 'fingerprint_kit'
    );
    const dustOption = (name) => lockable?.[name] ?? lockable?.scenarioData?.[name] ?? lockable?.doorProperties?.[name];
    
    // Start the PIN minigame
    window.MinigameFramework.startMinigame('pin', null, {
        title: keypadTitle('Enter PIN', lockable, type),
        correctPin: correctPin,
        // Scenario option (doors keep it on doorProperties), default 3
        maxAttempts: lockable?.maxAttempts || lockable?.scenarioData?.maxAttempts || lockable?.doorProperties?.maxAttempts || undefined, // undefined: the minigame default (5), or no limit with a PIN cracker
        // The server strips `requires`, so a non-4 PIN declares its length (pinLength is not secret)
        pinLength: correctPin ? correctPin.length : (lockable?.scenarioData?.pinLength || lockable?.doorProperties?.pinLength || 4),
        // The authored lockedHint, shown as a line inside the pad from open to close (a toast
        // here is pulled into the held queue by the minigame start). Plain text, set by textContent.
        lockedHint: getLockedHint(lockable),
        hasPinCracker: hasPinCracker,
        hasFingerprintKit: hasFingerprintKit,
        dustable: dustOption('dustable') === true,
        dustHint: typeof dustOption('dustHint') === 'string' ? dustOption('dustHint') : '',
        allowBackspace: true,
        lockable: lockable,
        type: type, // Pass type for server validation
        onRefused: options.onRefused, // object_unlock_failed for a wrong PIN the server refused
        onComplete: (success, result) => {
            if (success) {
                console.log('PIN MINIGAME SUCCESS');
                window.expectContainerAfterUnlock?.(lockable, type);
                // itemId tags the toast, so reopening this item (and only this one) can drop it (fix 7 R3)
                window.gameAlert(`Correct PIN! The ${type} is now unlocked.`, 'success', 'PIN Accepted', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                callback(true, result); // Pass result with serverResponse
            } else {
                console.log('PIN MINIGAME FAILED');
                // result.cancelled: the player just closed the pad -- say nothing
                if (!result?.cancelled && !window.minigameClosedByDamage?.()) {
                    // The authored lockedHint stays on the pad itself: not repeated in this toast
                    window.gameAlert("Failed to enter correct PIN.", 'error', 'PIN Rejected', 3000, refusalOptions(lockable));
                }
                callback(false, result);
            }
        }
    });
}

export function startPasswordMinigame(lockable, type, correctPassword, callback, options = {}) {
    console.log('Starting password minigame for', type, 'with password:', correctPassword);
    
    // Initialize the minigame framework if not already done
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        // Fallback to simple prompt
        const passwordInput = prompt(`Enter password:`);
        if (passwordInput === correctPassword) {
            console.log('PASSWORD SUCCESS (fallback)');
            window.gameAlert(`Correct password! The ${type} is now unlocked.`, 'success', 'Password Accepted', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
            callback(true);
        } else if (passwordInput !== null) {
            console.log('PASSWORD FAIL (fallback)');
            const rej = rejectionAlert(lockable, type, { message: "Incorrect password.", title: 'Password Rejected' });
            window.gameAlert(rej.message, 'error', rej.title, 3000, refusalOptions(lockable));
            callback(false);
        }
        return;
    }
    
    // Use the advanced minigame framework
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    
    // Start the password minigame
    window.MinigameFramework.startMinigame('password', null, {
        title: keypadTitle('Enter password', lockable, type),
        password: correctPassword,
        passwordHint: options.passwordHint || '',
        // The authored lockedHint as a line inside the pad; a note-only post-it view has none
        lockedHint: options.submitText ? '' : getLockedHint(lockable),
        showHint: options.showHint || false,
        showKeyboard: options.showKeyboard || false,
        maxAttempts: options.maxAttempts || 3,
        lockoutSeconds: options.lockoutSeconds || 0, // opt-in: attempts persist across reopening, then a lockout
        postitNote: options.postitNote || '',
        showPostit: options.showPostit || false,
        submitText: options.submitText || '', // a note-only post-it view: a submit shows this line, no server check
        hideNotepadButton: options.hideNotepadButton === true, // no Add-to-notepad button on that view
        lockable: lockable,
        type: type, // Pass type for server validation
        onRefused: options.onRefused, // door_unlock_failed for a wrong password at a door
        // A route object's preview, held or faded line (MCI J2): the lock screen would otherwise show the raw preview
        routeInfo: routeInfoOf(lockable?.scenarioData),
        routeInfoBind: routeInfoBinderOf(lockable?.scenarioData),
        requiresKeyboardInput: true, // Password minigame needs keyboard for text input
        onComplete: (success, result) => {
            if (success) {
                console.log('PASSWORD MINIGAME SUCCESS');
                window.expectContainerAfterUnlock?.(lockable, type);
                window.gameAlert(`Correct password! The ${type} is now unlocked.`, 'success', 'Password Accepted', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                callback(true, result); // Pass result with serverResponse
            } else {
                console.log('PASSWORD MINIGAME FAILED');
                // No toast for the player's own close (UX slice 2a R3 m3) or a refusal the screen said
                if (!window.minigameClosedByDamage?.() && !result?.closedByPlayer && !result?.refused) {
                    const rej = rejectionAlert(lockable, type, { message: "Failed to enter correct password.", title: 'Password Rejected' });
                    // The authored lockedHint stays on the pad itself: not repeated in this toast
                    window.gameAlert(rej.message, 'error', rej.title, 3000, refusalOptions(lockable));
                }
                callback(false, result);
            }
        }
    });
}

export function startRansomwareDisplayMinigame(lockable, type, options = {}) {
    console.log('Starting ransomware display minigame for', type, { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }

    const ransomwareDeployed = !!window.gameState?.globalVariables?.ransomware_deployed;
    if (!ransomwareDeployed) {
        console.log('Ransomware display launch skipped: ransomware_deployed is false');
        window.gameAlert('Workstation is currently operational.', 'info', 'System Status', 2500);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        const scene = lockable?.scene || window.game || null;
        window.MinigameFramework.init(scene);
    }

    window.MinigameFramework.startMinigame('ransomware-display', null, {
        title: options.title || 'Ransomware Impact Display',
        lockable: lockable,
        type: type,
        cancelText: options.cancelText || 'Close',
        onComplete: (success, result) => {
            console.log('Ransomware display minigame completed:', { success, result });
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    });
}

export function startSiemMinigame(lockable, callback, options = {}) {
    console.log('Starting SIEM minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('SIEM minigame unavailable.', 'error', 'Error', 3000);
        if (callback) callback(false, { reason: 'framework_unavailable' });
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData?.minigameData || {};
    const params = {
        title: 'SIEM Dashboard',
        lockable,
        showCancel: true,
        cancelText: 'Close Console',
        timeLimitSec: options.timeLimitSec || scenarioData.timeLimitSec,
        alertConfig: options.alertConfig || scenarioData.alertConfig,
        onComplete: (success, result) => {
            if (result?.aborted) {
                callback?.(false, result);
                return;
            }
            callback?.(success, result);
        }
    };

    window.MinigameFramework.startMinigame('siem-dashboard', null, params);
}


export function startEhrTerminalMinigame(lockable, options = {}) {
    console.log('Starting EHR terminal minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('EHR terminal unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData?.minigameData || {};
    const params = {
        title: scenarioData.name || lockable?.name || 'EHR Prescribing Terminal',
        lockable,
        customMessage: scenarioData.customMessage,
        cancelText: options.cancelText || 'Close Terminal',
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    };

    window.MinigameFramework.startMinigame('ehr-terminal', null, params);
}

export function startEsdPushbuttonMinigame(lockable, options = {}) {
    console.log('Starting ESD pushbutton minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('ESD control unavailable.', 'error', 'Error', 3000);
        options.onComplete?.(false, { reason: 'framework_unavailable' });
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    window.MinigameFramework.startMinigame('esd-pushbutton', null, {
        lockable,
        showCancel: true,
        onComplete: (success, result) => {
            options.onComplete?.(success, result);
        }
    });
}

export function startBackupRecoveryMinigame(lockable, type, callback, options = {}) {
    console.log('Starting backup recovery minigame', { lockable, type, options });

    const scenarioData = lockable?.scenarioData?.minigameData || {};
    const sources = options.sources
        || scenarioData.backupRecoverySources
        || scenarioData.backup_recovery_sources
        || scenarioData.recoverySources
        || null;

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Backup recovery console unavailable.', 'error', 'Error', 3000);
        callback?.(false, { reason: 'framework_unavailable' });
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    window.MinigameFramework.startMinigame('backup-recovery', null, {
        title: options.title || 'Backup Recovery Console',
        lockable: lockable,
        type: type,
        sources: sources,
        showCancel: true,
        cancelText: options.cancelText || 'Close Console',
        onComplete: (success, result) => {
            callback?.(success, result);
        }
    });
}

export function startCommandBoardMinigame(lockable, options = {}) {
    console.log('Starting Command Board minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Command board unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    window.MinigameFramework.startMinigame('command-board', null, {
        title: 'Major Incident Command Board',
        lockable,
        showCancel: false,
        requiresKeyboardInput: true,
        disableClose: options.disableClose === true
    });
}

export function startClaimsManagementSystemMinigame(lockable, options = {}) {
    console.log('Starting Claims Management System minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Claims management terminal unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData || {};
    const minigameData = scenarioData.minigameData || {};

    window.MinigameFramework.startMinigame('claims-management-system', null, {
        title: options.title || minigameData.title || scenarioData.name || 'Claims Management System',
        lockable,
        sections: options.sections || minigameData.sections,
        stateWrites: options.stateWrites || minigameData.stateWrites,
        printEnabled: options.printEnabled !== undefined ? options.printEnabled : minigameData.printEnabled,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    });
}

export function startWarrantyChecklistMinigame(lockable, options = {}) {
    console.log('Starting Warranty Checklist minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Warranty checklist unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData || {};
    const minigameData = scenarioData.minigameData || {};

    window.MinigameFramework.startMinigame('warranty-checklist', null, {
        title: options.title || minigameData.title || 'Warranty Compliance Checklist',
        lockable,
        warranties: options.warranties || minigameData.warranties,
        caseRef: options.caseRef || minigameData.caseRef,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    });
}
window.startWarrantyChecklistMinigame = startWarrantyChecklistMinigame;

export function startBlockchainExplorerMinigame(lockable, options = {}) {
    console.log('Starting Blockchain Explorer minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Chain analysis terminal unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData || {};
    const minigameData = scenarioData.minigameData || {};

    window.MinigameFramework.startMinigame('blockchain-explorer', null, {
        title:                options.title               || minigameData.title               || 'Chain Tracer',
        caseRef:              options.caseRef             || minigameData.caseRef             || '',
        currency:             options.currency            || minigameData.currency            || 'BTC',
        seedTransaction:      options.seedTransaction     || minigameData.seedTransaction,
        mixerFanOutThreshold: options.mixerFanOutThreshold ?? minigameData.mixerFanOutThreshold ?? 4,
        targetWalletAddress:  options.targetWalletAddress || minigameData.targetWalletAddress,
        stateWrites:          options.stateWrites         || minigameData.stateWrites         || {},
        lockable,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    });
}
window.startBlockchainExplorerMinigame = startBlockchainExplorerMinigame;

export function startShreddedDocumentMinigame(lockable, options = {}) {
    console.log('Starting Shredded Document minigame', { lockable, options });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Shredded document unavailable.', 'error', 'Error', 3000);
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    const scenarioData = lockable?.scenarioData || {};
    const minigameData = scenarioData.minigameData || {};

    window.MinigameFramework.startMinigame('shredded-document', null, {
        title:          options.title          || minigameData.title          || scenarioData.name || 'Document Reconstruction',
        documentTitle:  options.documentTitle  || minigameData.documentTitle  || null,
        strips:         options.strips         || minigameData.strips         || [],
        allowRotation:  options.allowRotation  ?? minigameData.allowRotation  ?? false,
        successMessage: options.successMessage || minigameData.successMessage || 'Document reconstructed.',
        stateWrites:    options.stateWrites    || minigameData.stateWrites    || {},
        lockable,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') {
                options.onComplete(success, result);
            }
        }
    });
}
window.startShreddedDocumentMinigame = startShreddedDocumentMinigame;

// Export for global access
window.startLockpickingMinigame = startLockpickingMinigame;
window.startKeySelectionMinigame = startKeySelectionMinigame;
window.startPinMinigame = startPinMinigame;
window.startPasswordMinigame = startPasswordMinigame;
window.startRansomwareDisplayMinigame = startRansomwareDisplayMinigame;
window.startSiemMinigame = startSiemMinigame;
window.startEhrTerminalMinigame = startEhrTerminalMinigame;
window.startBackupRecoveryMinigame = startBackupRecoveryMinigame;
window.startSiemMinigame = startSiemMinigame;
window.startCommandBoardMinigame = startCommandBoardMinigame;
window.startClaimsManagementSystemMinigame = startClaimsManagementSystemMinigame;
window.startEsdPushbuttonMinigame = startEsdPushbuttonMinigame;
window.startShreddedDocumentMinigame = startShreddedDocumentMinigame;

export function startInfusionPumpMinigame(lockable, type, callback) {
    console.log('Starting infusion pump minigame for', type, { lockable });
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Pump terminal unavailable.', 'error', 'Error', 3000);
        if (callback) callback(false, { reason: 'framework_unavailable' });
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('infusion-pump', null, {
        title: 'Infusion Pump Terminal',
        lockable,
        type,
        showCancel: true,
        cancelText: 'Close',
        onComplete: (success, result) => {
            if (callback) callback(success, result);
        }
    });
}
window.startInfusionPumpMinigame = startInfusionPumpMinigame;


export function startNetworkArchitectureMinigame(lockable, type, callback) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        if (callback) callback(false, { reason: 'framework_unavailable' });
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const sd = lockable?.minigameData || lockable || {};
    window.MinigameFramework.startMinigame('network-architecture', null, {
        showCancel: true, cancelText: 'Close Diagram',
        ...sd,
        lockable,
        onComplete: (success, result) => { if (callback) callback(success, result); }
    });
}
window.startNetworkArchitectureMinigame = startNetworkArchitectureMinigame;

export function startAlarmPanelMinigame(lockable, type, callback) {
    console.log('Starting alarm panel minigame for', type, { lockable });
    if (!window.MinigameFramework) {
        if (callback) callback(false, { reason: 'framework_unavailable' });
        return;
    }
    if (!window.MinigameFramework.mainGameScene) window.MinigameFramework.init(window.game);
    window.MinigameFramework.startMinigame('alarm-panel', null, {
        title: 'Facility Alarm Panel',
        lockable, type, showCancel: true, cancelText: 'Close Panel',
        onComplete: (success, result) => { if (callback) callback(success, result); }
    });
}
window.startAlarmPanelMinigame = startAlarmPanelMinigame;

export function startForensicDataPlatformMinigame(sprite) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const sd = sprite?.minigameData || sprite || {};
    window.MinigameFramework.startMinigame('forensic-data-platform', null, {
        showCancel: true,
        cancelText: 'Close Terminal',
        ...sd,
        lockable: sprite,
    });
}
window.startForensicDataPlatformMinigame = startForensicDataPlatformMinigame;

export function startNcscBriefMinigame(sprite) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('ncsc-brief', null, {
        title:      'NCSC Attribution Brief',
        showCancel: true,
        cancelText: 'Close',
        lockable: sprite
    });
}
window.startNcscBriefMinigame = startNcscBriefMinigame;

export function startDrugLibraryIntegrityMinigame(sprite) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('drug-library-integrity', null, {
        title:      'Drug Library Integrity Terminal',
        showCancel: true,
        cancelText: 'Close',
        sprite
    });
}
window.startDrugLibraryIntegrityMinigame = startDrugLibraryIntegrityMinigame;
export function startCoverageDecisionFormMinigame(sprite) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('coverage-decision-form', null, {
        title:      'Coverage Recommendation Form',
        showCancel: true,
        cancelText: 'Close',
        lockable: sprite
    });
}
window.startCoverageDecisionFormMinigame = startCoverageDecisionFormMinigame;

export function startCryptexMinigame(lockable, type, cryptexConfig, callback) {
    console.log('Starting cryptex password minigame', { lockable, type, cryptexConfig });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Cryptex password unavailable.', 'error', 'Error', 3000);
        callback?.(false, { reason: 'framework_unavailable' });
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    window.MinigameFramework.startMinigame('cryptex', null, {
        title: 'Cryptex Password',
        lockable,
        type,
        cryptexConfig: cryptexConfig || {},
        showCancel: true,
        cancelText: 'Cancel',
        onComplete: (success, result) => {
            callback?.(success, result);
        }
    });
}
window.startCryptexMinigame = startCryptexMinigame;

export function startCombinationMinigame(lockable, type, callback) {
    console.log('Starting combination padlock minigame', { lockable, type });

    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Combination padlock unavailable.', 'error', 'Error', 3000);
        callback?.(false, { reason: 'framework_unavailable' });
        return;
    }

    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }

    window.MinigameFramework.startMinigame('combination', null, {
        title: 'Combination Padlock',
        lockable,
        type,
        showCancel: true,
        cancelText: 'Cancel',
        onComplete: (success, result) => {
            callback?.(success, result);
        }
    });
}
window.startCombinationMinigame = startCombinationMinigame;

// Social-engineering overlays (mail client, intel board). socialOverlayParams
// supplies requiresKeyboardInput and disableClose; each overlay has its own Close.
export function startMailClientMinigame(sprite, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Mail terminal unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = sprite?.scenarioData?.minigameData || {};
    window.MinigameFramework.startMinigame('mail-client', null, socialOverlayParams({
        title: sprite?.scenarioData?.name || 'Mail',
        routeInfo: routeInfoOf(sprite?.scenarioData),
        routeInfoBind: routeInfoBinderOf(sprite?.scenarioData),
        accountIds: data.accountIds,
        defaultAccount: data.defaultAccount,
        // Optional: a send cap, the phone frame, a read-only mailbox (the client ignores absent ones).
        maxSends: data.maxSends,
        layout: data.layout,
        readOnly: data.readOnly,
        // Open Compose on this ink contact (contact id or npc id): ink-driven plain email.
        composeTo: data.composeTo,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        },
        ...options
    }));
}
window.startMailClientMinigame = startMailClientMinigame;

export function startIntelBoardMinigame(sprite, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Case file unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = sprite?.scenarioData?.minigameData || {};
    const params = {
        title: sprite?.scenarioData?.name || 'Case File',
        // Deduction plan 5.12 (S24): options win over minigameData; `||` keeps an empty mode on recon
        mode: options.mode || data.mode || 'recon',
        returnTo: options.returnTo,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    };
    // `view` and `allowSubmit` only when given, so a launch without them passes today's params.
    // allowSubmit only from a placed object (it carries objectId); a tag or mapping launch never closes the case.
    if (options.view) params.view = options.view;
    // A carried casebook never submits: tray items carry objectId 'inventory_' + id (systems/inventory.js).
    if (data.allowSubmit) params.allowSubmit = !!sprite?.objectId && !String(sprite.objectId).startsWith('inventory_');
    // openKey (`# trigger_minigame:case-file mode=deduction openKey=true`): the first draw shows the key open,
    // so a phone's key sheet needs no tap. Only a real true counts (the tag parses "false" to false).
    if (data.openKey === true) params.openKey = true;
    window.MinigameFramework.startMinigame('intel-board', null, socialOverlayParams(params));
}
window.startIntelBoardMinigame = startIntelBoardMinigame;

// OSINT workstation (P2-W): opens only the sites in minigameData.siteIds (all sites when absent).
export function startOsintBrowserMinigame(sprite, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Workstation unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = sprite?.scenarioData?.minigameData || {};
    window.MinigameFramework.startMinigame('osint-browser', null, socialOverlayParams({
        title: sprite?.scenarioData?.name || 'Workstation',
        routeInfo: routeInfoOf(sprite?.scenarioData),
        routeInfoBind: routeInfoBinderOf(sprite?.scenarioData),
        siteIds: data.siteIds,
        start: data.start,
        // Clue rules: the workstation the server checks before it fills a post that shows a dealt clue (GET /osint_texts)
        // (a laptop app sends the id it opens under, laptop_app_<app id>, and the server checks the laptop is held)
        launcherId: (typeof sprite?.objectId === 'string' && sprite.objectId.startsWith('laptop_app_'))
            ? sprite.objectId : sprite?.scenarioData?.id,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
window.startOsintBrowserMinigame = startOsintBrowserMinigame;

// Inbox triage (P3-W): the starter lives in triage-starter.js so tests can load it alone.
window.startInboxTriageMinigame = startInboxTriageMinigame;

// Awareness episode kiosk (P7-H): episode-starter.js holds the starter.
window.startEpisodeRunner = startEpisodeRunner;

// Landing-page builder (P5-G): the workstation opens the page named in
// minigameData.landingPageId. The overlay derives the target from the page's single
// `targets` key when targetId is absent (07 section 5). A workstation launch has no
// kitId, so gameResult.kitId is null there; the mail Attach launch passes kitId.
export function startLandingPageBuilder(sprite, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Page builder unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = sprite?.scenarioData?.minigameData || {};
    window.MinigameFramework.startMinigame('landing-page-builder', null, socialOverlayParams({
        title: sprite?.scenarioData?.name || 'Page Builder',
        landingPageId: options.landingPageId || data.landingPageId,
        targetId: options.targetId || data.targetId,
        kitId: options.kitId,
        view: options.view || data.view,
        returnTo: options.returnTo,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
window.startLandingPageBuilder = startLandingPageBuilder;

// Engagement report (P6-W): the workstation opens the report built from the case records.
export function startEngagementReport(sprite, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Report workstation unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('engagement-report', null, socialOverlayParams({
        title: sprite?.scenarioData?.name || 'Engagement Report',
        returnTo: options.returnTo,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
window.startEngagementReport = startEngagementReport;

// Mock authenticator (P7-W3): params { pushes, approvesAt, mode, onComplete, returnTo }.
// socialOverlayParams sets requiresKeyboardInput and disableClose before construction.
export function startAuthenticator(params = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Authenticator unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('authenticator', null, socialOverlayParams({
        ...params,
        onComplete: (success, result) => {
            if (typeof params.onComplete === 'function') params.onComplete(success, result);
        }
    }));
}
window.startAuthenticator = startAuthenticator;

// Live authenticator (ops layer S8a): the held phone's real prompts. params { npcId, returnTo, onComplete }.
export function startAuthenticatorLive(params = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Authenticator unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    return window.MinigameFramework.startMinigame('authenticator-live', null, socialOverlayParams({
        ...params,
        onComplete: (success, result) => {
            if (typeof params.onComplete === 'function') params.onComplete(success, result);
        }
    }));
}
window.startAuthenticatorLive = startAuthenticatorLive;

// Code device (ops layer S8a): params { itemId, returnTo, onComplete }. Alone it just closes; as a
// child (returnTo set) it returns to the sign-in screen.
export function startCodeDevice(params = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Code device unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    return window.MinigameFramework.startMinigame('code-device', null, socialOverlayParams({
        ...params,
        onComplete: (success, result) => {
            if (typeof params.onComplete === 'function') params.onComplete(success, result);
        }
    }));
}
window.startCodeDevice = startCodeDevice;

// Authenticator device (a room object): the push stream is the object's minigameData
// ({ pushes, approvesAt } or { choice, pushTemplate, defenderNote }, plus optional strings).
// With setGlobalPrefix, closing the phone writes <prefix>approved (never cleared once true)
// and <prefix>sent (the best count so far).
export function startAuthenticatorDevice(sprite, options = {}) {
    const { setGlobalPrefix, ...stream } = sprite?.scenarioData?.minigameData || {};
    const prefix = typeof setGlobalPrefix === 'string' && setGlobalPrefix ? setGlobalPrefix : null;
    startAuthenticator({
        title: sprite?.scenarioData?.name || 'Authenticator',
        ...stream,
        onComplete: (success, result) => {
            if (success && prefix && result && !result.aborted) {
                const g = window.gameState?.globalVariables || {};
                if (result.approvedAt !== null && result.approvedAt !== undefined) writeGlobal(`${prefix}approved`, true);
                const sent = Number(result.sent) || 0;
                writeGlobal(`${prefix}sent`, Math.max(sent, Number(g[`${prefix}sent`]) || 0));
            }
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    });
}
window.startAuthenticatorDevice = startAuthenticatorDevice;

// Pretext preparation (P4-T0). The callId branches in interactions.js call this
// after the lockout check. socialOverlayParams sets requiresKeyboardInput and
// disableClose before startMinigame reads them. The overlay draws its own Close.
export function startPretextPrepMinigame(params = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Call preparation unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    window.MinigameFramework.startMinigame('pretext-prep', null, socialOverlayParams(params));
}
window.startPretextPrepMinigame = startPretextPrepMinigame;

// Card window (EH1 blank cards): a held blank (type `blank_card`), a printer on the laptop
// ({ mode: 'print' }) or an NPC who hands cards out ({ mode: 'give' }).
export function startBlankCard(obj = {}, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Card window unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = obj?.scenarioData?.minigameData || obj?.minigameData || {};
    const params = { ...options };
    if (params.mode === undefined && typeof data.mode === 'string') params.mode = data.mode;
    return window.MinigameFramework.startMinigame('blank-card', null, socialOverlayParams({
        ...params,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
window.startBlankCard = startBlankCard;

// IT request form (ops layer S8b): object type `helpdesk_form`, through the starter registry (the
// scene registers the type). Takes { deskId, pcId? } from the object's minigameData, from a bare
// object, or from options (options win); returnTo and onComplete go through as the scene takes them.
export function startHelpdeskRequest(obj = {}, options = {}) {
    if (!window.MinigameFramework) {
        console.error('MinigameFramework not available');
        window.gameAlert('Request form unavailable.', 'error', 'Error', 3000);
        return;
    }
    if (!window.MinigameFramework.mainGameScene) {
        window.MinigameFramework.init(window.game);
    }
    const data = obj?.scenarioData?.minigameData || obj?.minigameData || obj || {};
    const params = { ...options };
    for (const key of ['deskId', 'pcId']) {
        if (params[key] === undefined && typeof data[key] === 'string' && data[key]) params[key] = data[key];
    }
    return window.MinigameFramework.startMinigame('helpdesk-request', null, socialOverlayParams({
        ...params,
        onComplete: (success, result) => {
            if (typeof options.onComplete === 'function') options.onComplete(success, result);
        }
    }));
}
window.startHelpdeskRequest = startHelpdeskRequest;
