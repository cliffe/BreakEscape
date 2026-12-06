// Which reason enterRoom reports when a door click did not open the door (pure, no engine imports).
// 'door-locked' is for a real lock overlay only. A conversation or PC minigame that happens to be
// open is not the door's lock: it gets 'blocked-by-minigame' so walkers do not call an unlocked door locked.

/** Minigame registry ids that are a lock's own overlay (see systems/unlock-system.js). */
export const LOCK_MINIGAME_IDS = new Set([
    'lockpicking', 'lockpicking-phaser', 'pin', 'password', 'rfid',
    'biometrics', 'fingerprint-reader', 'bluetooth-scanner', 'ble-scanner', 'code-device'
]);

/** Conversation minigames enterRoom may close before it clicks a door. */
export const CONVERSATION_MINIGAME_IDS = new Set(['person-chat', 'phone-chat']);

export function isLockMinigame(mg) {
    return !!mg && (LOCK_MINIGAME_IDS.has(mg.id) || LOCK_MINIGAME_IDS.has(mg.type));
}

export function isConversationMinigame(mg) {
    return !!mg && CONVERSATION_MINIGAME_IDS.has(mg.id);
}

/** @returns {{reason: string, hint: string, details?: object}} */
export function doorNotOpenReason(mg) {
    if (!mg) {
        return { reason: 'door-did-not-open', hint: 'Clicking the door did not open it. Check drainLog() for why.' };
    }
    if (isLockMinigame(mg)) {
        return { reason: 'door-locked', hint: 'The door opened a lock: solve it with the lock command, then enter again.' };
    }
    const name = mg.id || mg.type || 'a minigame';
    return {
        reason: 'blocked-by-minigame',
        details: { minigame: name },
        hint: `The door was not opened because "${name}" is open and is not this door's lock. `
            + 'Close it (window.__test.minigame.close()), then enter again. The door may not be locked.'
    };
}
