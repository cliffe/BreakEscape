/**
 * UNLOCK SYSTEM
 * =============
 * 
 * Handles all unlock logic for doors and items.
 * Supports multiple lock types: key, pin, password, biometric, bluetooth.
 * This system coordinates between various subsystems to perform unlocking.
 */

import { DOOR_ALIGN_OVERLAP } from '../utils/constants.js';
// IMPORTANT: version must match all other imports of rooms.js — mismatched ?v= strings
// create separate module instances with separate rooms objects, causing state to diverge.
import { rooms } from '../core/rooms.js';
import { unlockDoor } from './doors.js';
import { startLockpickingMinigame, startKeySelectionMinigame, startPinMinigame, startPasswordMinigame, startRansomwareDisplayMinigame, startBackupRecoveryMinigame, startInfusionPumpMinigame } from './minigame-starters.js';
import { playUISound } from './ui-sounds.js';
import { appendLockedHint, appendRfidReaderCue, rfidReaderCueDuration, lockedHintDuration, showLockedHintToast, doorRefusalTitle, refusalOptions, lockItemId } from '../utils/locked-hint.js';
import { startFingerprintReader } from '../minigames/biometrics/fingerprint-reader-minigame.js';
import { applyBlePairEffects } from '../minigames/ble-scanner/ble-scanner-minigame.js';
import { catchLockpickInView, anyKeyMightFitLock, lockKeyPinsOf } from './lockpick-catch.js';
import { unlockWithRouteRoomRetry, lockScopeRefusalLine, lockScopeRefusal, SECOND_STEP_CANCELLED } from '../utils/lock-scope-refusal.js';
import { afterContainerUnlock } from '../utils/dispense-on-unlock.js';
import { remoteOffMessage, notRespondingMessage, unreachableMessage } from '../utils/remote-host-text.js';
import { applySetVariables, readSetVariables, firePendingRead } from '../utils/read-action.js';

// Helper function to notify server of unlock and get room/container data.
// sample (server trust S10): the fingerprint the reader accepted, already trimmed to the fields the
// server keeps (sampleForServer); it rides the POST as biometricSamples: [sample], so a lock with
// requiresSample is checked against it even before the next sync. Omitted, the sample is simply not sent (the POST otherwise carries the same fields).
// extra (room preload S3b): fields spread into the POST, only ever { opener: 'npc', npcId } from an NPC opening a door,
// so the server's downgrade-only path can answer with a preview instead of a real unlock.
export async function notifyServerUnlock(lockable, type, method, sample, extra) {
    let serverResponse;
    const apiClient = window.ApiClient || window.APIClient;
    const gameId = window.breakEscapeConfig?.gameId;

    if (apiClient && gameId) {
        try {
            // Get target ID
            const targetId = unlockTargetId(lockable, type);

            console.log(`Notifying server of ${method} unlock:`, { type, targetId });
            // Shared object-unlock POST with the GATED_DOOR §3.6 route-room retry (one sync, one
            // re-post on a room_not_reachable retryable body; never for a door).
            const body = { ...(sample ? { biometricSamples: [sample] } : {}), ...(extra || {}) };
            serverResponse = Object.keys(body).length
                ? await unlockWithRouteRoomRetry(type, targetId, null, method, body)
                : await unlockWithRouteRoomRetry(type, targetId, null, method);
            // A key counts as used only once the server has opened the lock (key-order.js)
            if (method === 'key') window.keyOrder?.opened(!!serverResponse?.success);
            // The answer tells the preload bookkeeping whether the server promoted the room behind a door
            if (type === 'door' && serverResponse && window.roomPreload?.enabled?.()) {
                try { window.roomPreload.noteHandshake?.(targetId, serverResponse); } catch (e) { /* bookkeeping only */ }
            }

            // Populate container contents if returned
            if (serverResponse && serverResponse.hasContents && serverResponse.contents && lockable.scenarioData) {
                lockable.scenarioData.contents = serverResponse.contents;
            }
        } catch (error) {
            // Non-retryable refusal, or still refused after the one re-post (the room never
            // promoted, i.e. a forge): surface as the normal refusal, exactly as before.
            // S8c: a second step the player did not pass: no refusal text of ours, the lock
            // step already gave its own feedback. The callers see no success and mark nothing open.
            if (isSecondStepCancel(error)) {
                // The tone and "Not approved." (nothing for the player's own X) are lockStep's, said once here:
                // no pad is up on this path to say them (the pads say them through lockScopeRefusalLine)
                try { window.lockStep?.cancelFeedback?.(error); } catch (e) { /* feedback must not break the unlock */ }
                return { success: false, secondStepCancelled: true };
            }
            // E-NP: the server refused a lockpick at a warded lock that was offered anyway (a stale
            // bundle): show its line and open nothing locally
            if (error?.status === 403 && error?.body?.reason === 'not_pickable') {
                const line = error.body.message || WARDED_DEFAULT_MESSAGE;
                window.gameAlert?.(appendLockedHint(line, lockable), 'error', 'Locked', lockedHintDuration(lockable, 4000, line), { whole: true, ...refusalOptions(lockable) });
                return { success: false, notPickable: true };
            }
            console.error(`Failed to notify server of ${method} unlock:`, error);
            // S10 R2 n4: a request that never got an HTTP answer (no status) on a lock that needs the
            // server's word (or a 5xx, which a retry will not change) is a reader/network problem, not a rejected print; say so apart from a 422.
            if (method === 'biometric' && sample && (!error || error.status == null || error.status >= 500) && lockRequiresSample(lockable)) {
                return { success: false, networkError: true };
            }
            // A door only: a timeout, or a 4xx whose reply could not be read (ApiClient's stand-in
            // body), says nothing about the lock, so it is not a refusal
            if (type === 'door' && (error?.status === 408 || error?.body?.error === 'Unknown error')) {
                return { success: false, networkError: true };
            }
            // A plain refusal (4xx, e.g. 422 key not held / 403): the callers must not unlock locally
            if (error && error.status >= 400 && error.status < 500) return { success: false, refused: true, reason: error.body?.reason, error };
            // No HTTP answer at all (network error) or a 5xx: nothing was granted, so nothing opens locally
            return { success: false, networkError: true };
        }
    }

    return serverResponse;
}

// True when the server was asked for this unlock (same condition as notifyServerUnlock) and its
// answer is not a yes: a refusal, a network failure or no answer. Locks disabled for testing
// (method 'disabled') and the no-gameId offline path are never refused.
function serverRefusedUnlock(serverResponse, method) {
    const apiClient = window.ApiClient || window.APIClient;
    const asked = !!apiClient && !!window.breakEscapeConfig?.gameId;
    if (!asked || method === 'disabled') return false;
    return !serverResponse || serverResponse.success === false;
}

// The request got no answer, or a server fault judged nothing: not a refusal, so never "Access denied".
// The attempt cost nothing and the player can make it again.
export function noAnswerAlert(line = "Couldn't reach the lock. Try again.") {
    window.gameAlert?.(line, 'error', 'No connection', 3000);
}

// The same for a door or container that isn't locked: opening it still asks the server, but there is
// no lock for the player to have failed to reach.
const NOT_LOCKED_NO_ANSWER = "Couldn't open it. Try again.";

// The same for a door that isn't locked, in the words a door uses when its far room fails to load
// (doors.js failDoorOpen)
function noAnswerOpening(type) {
    if (type !== 'door') return noAnswerAlert(NOT_LOCKED_NO_ANSWER);
    window.gameAlert?.("The door won't open just now. Try again.", 'error', 'Door', 3000);
}

// The key or pick attempt was refused by the server (or never answered): say so in plain words.
function refusedAttemptAlert(serverResponse, method, lockable) {
    if (serverResponse?.secondStepCancelled || serverResponse?.notPickable) return; // already said
    if (serverResponse?.networkError || !serverResponse) {
        noAnswerAlert();
        return;
    }
    // The server's reason first: a switched-off or expired lock, or a room not reached yet, is
    // not a key that does not fit (saying so would cost a player the right clue route)
    const scopeLine = lockScopeRefusalLine(serverResponse.error);
    if (scopeLine) {
        window.gameAlert(appendLockedHint(scopeLine, lockable), 'warning', '', lockedHintDuration(lockable, 3000, scopeLine), { whole: true, ...refusalOptions(lockable) });
        return;
    }
    let line;
    if (serverResponse.reason === 'room_not_reachable') line = 'Nothing happens. Try again.';
    else if (method === 'key') line = 'That key doesn\'t fit.';
    else line = 'The lock won\'t give.';
    window.gameAlert(appendLockedHint(line, lockable), 'warning', '', lockedHintDuration(lockable, 3000, line), { whole: true, ...refusalOptions(lockable) });
}

// S8c: the error a cancelled second step rejects with (status 403, reason second_step_cancelled).
function isSecondStepCancel(error) {
    try {
        if (window.lockStep?.isCancel?.(error)) return true;
    } catch (e) { /* fall through to the plain shape check */ }
    return !!error && error.status === 403 && error.body?.reason === 'second_step_cancelled';
}

// A reader, card or radio unlock the server refused (or never answered): one plain line, said once.
// The server's own reason first (a switched-off or expired lock is not a wrong card or print), then
// the network wording, then the case's own line. Nothing here says the unlock worked.
function readerRefusalAlert(serverResponse, lockable, { line, title, networkLine }) {
    if (serverResponse?.secondStepCancelled || serverResponse?.notPickable) return; // already said
    if (serverResponse?.networkError || !serverResponse) {
        noAnswerAlert(networkLine);
        return;
    }
    const scopeLine = lockScopeRefusalLine(serverResponse.error);
    // A room not reached yet is not the card either: the same plain line as refusedAttemptAlert
    const notReached = !scopeLine && serverResponse.reason === 'room_not_reachable';
    const text = scopeLine || (notReached ? 'Nothing happens. Try again.' : line);
    window.gameAlert(appendLockedHint(text, lockable), scopeLine || notReached ? 'warning' : 'error', scopeLine || notReached ? '' : title, lockedHintDuration(lockable, scopeLine || notReached ? 3000 : 4000, text), { whole: true, ...refusalOptions(lockable) });
}

// A refusal of the card or device itself: the server answered, and not with a scope reason (a
// switched-off or expired lock). A dropped request or a scope refusal is not the player's mistake,
// so it raises no door_unlock_failed and no reject buzz.
function isCardOrDeviceRefusal(serverResponse) {
    if (!serverResponse || serverResponse.networkError) return false;
    if (serverResponse.reason === 'room_not_reachable') return false; // a route not reached yet, not a wrong card
    return !lockScopeRefusalLine(serverResponse.error);
}

// S8c: a lock with a second step. The starters and readers hold back their success wording for it,
// so the callers here raise it once the final server answer says success. Reads the same three
// places the starters do: the object's own data, the door's properties, the door's room.
function lockHasSecondStep(lockable) {
    return !!(lockable?.scenarioData?.secondStep || lockable?.doorProperties?.secondStep
        || window.gameScenario?.rooms?.[lockable?.doorProperties?.connectedRoom]?.secondStep);
}

// Server trust S10: a biometric lock the server checks against a reached, matching sample. Read
// from the same places as lockHasSecondStep.
function lockRequiresSample(lockable) {
    return !!(lockable?.scenarioData?.requiresSample || lockable?.doorProperties?.requiresSample
        || window.gameScenario?.rooms?.[lockable?.doorProperties?.connectedRoom]?.requiresSample);
}

// The id the server knows a lock by: a door's connected room, or the object's id.
function unlockTargetId(lockable, type) {
    if (type === 'door') {
        return lockable.doorProperties?.connectedRoom || lockable.doorProperties?.roomId;
    }
    return lockable.scenarioData?.id || lockable.scenarioData?.name || lockable.objectId;
}

// object_unlock_failed: a wrong guess at a lockable that is not a door (door_unlock_failed covers
// doors). A scenario's NPCs and tasks can react to it, for instance a guard who notices repeated
// wrong keys. The event gives nothing away: no guess, no answer, no pin or cut values, and nothing
// about how close the guess was. (Kept in this file: test harnesses stub unlock-system's imports.)
// BEGIN object_unlock_failed helpers
// Was this server answer to a key or pick attempt a plain wrong-guess refusal? False for a network
// error, no answer, a cancelled second step, a switched-off or expired lock and a room not reached
// yet: none of those is the player being wrong.
function isWrongGuessRefusal(serverResponse) {
    if (!serverResponse || serverResponse.networkError || serverResponse.secondStepCancelled) return false;
    if (serverResponse.notPickable || serverResponse.refused !== true) return false;
    if (serverResponse.reason === 'room_not_reachable') return false;
    if (lockScopeRefusal(serverResponse.error)) return false;
    return true;
}

// Emit object_unlock_failed and object_unlock_failed:<objectId>. The payload is exactly
// { objectId, roomId, lockType, method, reason }. Returns it, or null when nothing was emitted.
function emitObjectUnlockFailed(dispatcher, { objectId, roomId, lockType, method, reason }) {
    if (!dispatcher || !objectId) return null;
    const payload = { objectId, roomId: roomId || null, lockType: lockType || null, method: method || null, reason: reason || null };
    dispatcher.emit('object_unlock_failed', payload);
    dispatcher.emit(`object_unlock_failed:${objectId}`, payload);
    return payload;
}
// END object_unlock_failed helpers

// Helper function to check if two rectangles overlap
function boundsOverlap(rect1, rect2) {
    return rect1.x < rect2.x + rect2.width &&
           rect1.x + rect1.width > rect2.x &&
           rect1.y < rect2.y + rect2.height &&
           rect1.y + rect1.height > rect2.y;
}

/**
 * What RFID credentials the player currently holds for a lock's `requires` (a card id
 * or an array of them). Shared by the rfid unlock path below and the gate clone-as-entry
 * path (doors.js), so both agree on what counts as a valid card or clone.
 *
 * A match is a physical keycard, or a card saved on an rfid_cloner, whose id is one of
 * the required ids. A card's id is its explicit `card_id`, else the lock it opens
 * (window.lockRef) — the same rule everywhere.
 */
export function evaluateRfidCredential(requires) {
    const requiredCardIds = Array.isArray(requires) ? requires : [requires];
    const items = (window.inventory && window.inventory.items) || [];
    const getCardId = (cardData) => cardData.card_id || window.lockRef(cardData);
    // A cancelled card_id (left-card consequence, §3.3b) no longer counts — neither the
    // physical keycard nor a saved clone of it. The card still shows in the reader/cloner
    // UI (so the player sees it refused there too, handled in rfid-minigame.js); it just
    // never satisfies the lock.
    const revoked = (id) => (typeof window !== 'undefined' && window.isCardRevoked) ? window.isCardRevoked(id) : false;

    const keycards = items.filter(item =>
        item && item.scenarioData && item.scenarioData.type === 'keycard');
    const matchingKeycard = keycards.find(card =>
        requiredCardIds.includes(getCardId(card.scenarioData)) && !revoked(getCardId(card.scenarioData)));

    const cloner = items.find(item =>
        item && item.scenarioData && item.scenarioData.type === 'rfid_cloner');
    const savedCards = (cloner && cloner.scenarioData && cloner.scenarioData.saved_cards) || [];
    const hasValidClone = savedCards.some(card =>
        requiredCardIds.includes(getCardId(card)) && !revoked(getCardId(card)));

    return {
        requiredCardIds,
        keycards,
        matchingKeycard,
        hasValidCard: !!matchingKeycard,
        cloner,
        hasCloner: !!cloner,
        savedCards,
        hasValidClone
    };
}

/** True when the player holds a keycard or saved clone satisfying `requires`. */
export function playerHoldsRfidCredentialFor(requires) {
    if (requires == null) return false;
    const r = evaluateRfidCredential(requires);
    return r.hasValidCard || r.hasValidClone;
}

/** True when an rfid lock carries an access list (roles or people, access model 4.1). */
export function hasRfidAccessList(lockRequirements) {
    const access = lockRequirements && lockRequirements.access;
    return !!access && typeof access === 'object' && !Array.isArray(access);
}

/**
 * Every card id the player holds, for an rfid lock with an access list: the keycards
 * in the inventory and the cards saved on a card copier, each id once. A card's id is
 * worked out as evaluateRfidCredential does. The client never resolves a card to its
 * owner's roles: the server does, because the admitted NPC may be in a room the client
 * has not loaded (access model 4.1).
 *
 * { copies: false } leaves the copier's saved cards out: the first request at an access-list
 * door carries the physical keycards only, because a copy opens a door only through the
 * copier's Emulate, one copy per request (UX slice 3b, q97).
 */
export function heldRfidCardIds({ copies = true } = {}) {
    const items = (window.inventory && window.inventory.items) || [];
    const getCardId = (cardData) => cardData.card_id || window.lockRef(cardData);
    // A cancelled card_id (the left-card consequence, §3.3b) is left out, so the UI never
    // offers it and the server is never asked to open an access-list door with it. The server
    // refuses it anyway (Game#held_rfid_cards), but the two must agree, as evaluateRfidCredential
    // already drops a revoked card from the requires path.
    const revoked = (id) => (typeof window !== 'undefined' && window.isCardRevoked) ? window.isCardRevoked(id) : false;
    const ids = [];
    const add = (cardData) => {
        if (!cardData) return;
        const id = getCardId(cardData);
        if (id != null && id !== '' && !revoked(id) && !ids.includes(String(id))) ids.push(String(id));
    };
    items.forEach(item => {
        if (item && item.scenarioData && item.scenarioData.type === 'keycard') add(item.scenarioData);
    });
    if (copies) items.forEach(item => {
        if (item && item.scenarioData && item.scenarioData.type === 'rfid_cloner') {
            (item.scenarioData.saved_cards || []).forEach(add);
        }
    });
    return ids;
}

// A refusal that is not the card: a scope refusal (switched-off, expired or unreachable lock) gives
// { outcome: 'scope', line }, a room not reached yet gives { outcome: 'not_reachable' }. null for
// anything else (a wrong card is the player's, and stays 'denied').
function accessRefusalNotCard(error) {
    // A cancelled second step is its own outcome; check before the line helper, which gives lockStep's feedback
    if (lockScopeRefusal(error) === SECOND_STEP_CANCELLED) return null;
    const line = lockScopeRefusalLine(error);
    if (line) return { outcome: 'scope', line };
    if (error?.body?.reason === 'room_not_reachable') return { outcome: 'not_reachable' };
    return null;
}

// The line for an access-list refusal that is not the card (same rules as refusedAttemptAlert):
// the server's scope line, or "Nothing happens. Try again." No reject sound, no door_unlock_failed.
function accessNotCardAlert(answer, lockable) {
    const line = answer.outcome === 'scope' ? answer.line : 'Nothing happens. Try again.';
    window.gameAlert(appendLockedHint(line, lockable), 'warning', '', lockedHintDuration(lockable, 3000, line), { whole: true, ...refusalOptions(lockable) });
}

/** Longest the access-list post waits for the state flush; a slow or hung sync must not freeze the reader. */
export const RFID_SYNC_WAIT_MS = 3000;

/** Waits for `promise` for at most `ms`, then carries on (the deadline is not an error). */
function withinMs(promise, ms) {
    let timer;
    const deadline = new Promise(resolve => { timer = setTimeout(resolve, ms); });
    return Promise.race([Promise.resolve(promise), deadline]).finally(() => clearTimeout(timer));
}

/**
 * Ask the server to open an rfid lock with an access list, sending every held card id in
 * one request. Resolves to { outcome, response }: 'unlocked' (response is the server's
 * answer), 'uid_only' (a held card would pass but is a UID-only copy and the lock does
 * not take one), 'scope' (the lock is switched off, expired or unreachable: { line } says so, and
 * it is not the card), 'not_reachable' (a room not reached yet, also not the card), 'denied' (any
 * other refusal) or 'error' (no answer from the server).
 */
export async function requestRfidAccessUnlock(lockable, type, cardIds) {
    const apiClient = window.ApiClient || window.APIClient;
    if (!apiClient) return { outcome: 'error', response: null };
    // A card copy saved a moment ago is still being recorded (rfid-minigame.js
    // recordCloneOnServer): wait for it, or the server refuses the copy it has not seen.
    const pendingRecord = window.pendingCardCloneRecord;
    if (pendingRecord && typeof pendingRecord.then === 'function') {
        try { await pendingRecord; } catch (e) { /* the record's own failure is logged there */ }
    }
    // A scenario global set a moment ago (a lock switched off) must reach the server before it
    // answers, or the player gets a wrong card; never blocks on a failed sync
    // A flush that hangs must not freeze the reader, so the wait is capped and the post goes anyway
    try { await withinMs(window.stateSync?.syncConfirmed?.(), RFID_SYNC_WAIT_MS); } catch (e) { /* ask anyway */ }
    try {
        // The shared post: an honest player one sync behind gets the silent re-post
        const response = await unlockWithRouteRoomRetry(type, unlockTargetId(lockable, type), null, 'rfid',
            { card_ids: cardIds });
        if (response && response.success) return { outcome: 'unlocked', response };
        return { outcome: response && response.reason === 'uid_only' ? 'uid_only' : 'denied', response };
    } catch (error) {
        // S8c: a cancelled second step is neither a uid_only nor a denied card
        if (isSecondStepCancel(error)) return { outcome: 'second_step_cancelled', response: error.body || null };
        // A server fault (5xx) judged no card
        if (error && error.status && error.status < 500) {
            const body = error.body || {};
            const notCard = accessRefusalNotCard(error);
            if (notCard) return { ...notCard, response: body };
            return { outcome: body.reason === 'uid_only' ? 'uid_only' : 'denied', response: body };
        }
        console.error('RFID access list unlock failed:', error);
        return { outcome: 'error', response: null };
    }
}

/**
 * The success toast after an RFID unlock: which card opened it, and whether it was the
 * card itself or the copier playing back a copy. result: { cardName, emulated }, or
 * { viaCopy: true } when the server says only that a copy passed, not whose, or
 * { alreadyOpen: true } when it was open before the request. type: 'door' or an object.
 */
export function rfidOpenedLine(result, type = 'door') {
    // The server says it was open before this request (R2 m2): no card is credited
    if (result && (result.alreadyOpen === true || result.serverResponse?.alreadyOpen === true)) {
        return type === 'door' ? 'The door is already open.' : 'It is already open.';
    }
    if (result && result.viaCopy === true) return 'Opened with a copied card.';
    const name = result && typeof result.cardName === 'string' && result.cardName.trim();
    if (!name) return 'Card accepted.';
    return result.emulated ? `Opened with your copy of ${name}.` : `Opened with ${name}.`;
}

/**
 * What an access-list unlock answer says about the card that passed. The server names the
 * player's own keycard (cardId) but, for a copy, answers only viaCopy: naming the copy
 * would tell the player whose identity the list admits.
 */
export function rfidAccessUnlockResult(response) {
    if (response && response.alreadyOpen === true) return { alreadyOpen: true };
    if (response && response.viaCopy === true) return { viaCopy: true };
    return rfidCardForId(response && response.cardId);
}

/**
 * The card behind an access-list unlock by the player's own keycard: the server answers
 * with its id (cardId). A keycard in the inventory is the card itself; a card saved on the
 * copier is a copy. null when the id is not one the player holds.
 */
export function rfidCardForId(cardId) {
    if (cardId == null || cardId === '') return null;
    const id = String(cardId);
    const items = (window.inventory && window.inventory.items) || [];
    const getCardId = (d) => d && (d.card_id || window.lockRef?.(d));
    const keycard = items.find(it => it?.scenarioData?.type === 'keycard' && String(getCardId(it.scenarioData)) === id);
    if (keycard) return { cardName: keycard.scenarioData.name || null, emulated: false };
    for (const it of items) {
        if (it?.scenarioData?.type !== 'rfid_cloner') continue;
        const saved = (it.scenarioData.saved_cards || []).find(c => String(getCardId(c)) === id);
        if (saved) return { cardName: saved.name || null, emulated: true };
    }
    return null;
}

/** The reader the copier is held to: a door's sign, else the object's name. */
export function rfidReaderName(target) {
    return doorRefusalTitle(target, '') || target?.scenarioData?.name || '';
}

export const ACCESS_DENIED_LINE_MAX = 199;

// One rule for the toast and the copier: plain text, 1 to 199 characters, no line break.
// Anything else is dropped, so the engine's own sentence shows instead of a clipped line.
function cleanDeniedLine(raw) {
    if (typeof raw !== 'string') return '';
    const line = raw.trim();
    if (!line || line.length > ACCESS_DENIED_LINE_MAX || /[\r\n]/.test(line)) return '';
    return line;
}

/** An object's own refusal line, cleaned, or '' when it has none or it breaks the rule. */
export function rfidCustomDeniedLine(lockable) {
    return cleanDeniedLine(lockable?.scenarioData?.accessDeniedLine);
}

/**
 * Why an access-list reader refused every card held, in the world's terms: no role or
 * person is named, only that the door keeps a list (by role, or by named people).
 * An object's own `accessDeniedLine` (plain text from the scenario) replaces the wording.
 */
export function rfidAccessDeniedLine(access, type = 'door', customLine = '') {
    const custom = cleanDeniedLine(customLine);
    if (custom) return custom;
    const what = type === 'door' ? 'door' : 'lock';
    const roles = access && Array.isArray(access.roles) && access.roles.length > 0;
    const people = access && Array.isArray(access.people) && access.people.length > 0;
    if (people && !roles) return `None of your cards is on this ${what}'s list. It opens for named people only.`;
    return `None of your cards is cleared for this ${what}. It opens only for staff with the right access.`;
}

// ── Sign-in PCs (access model 5.3, step 8) ─────────────────────────────────
// A `lockType: "login"` PC is opened by a session, never by unlockTarget: the PC stays
// locked in every room response, so the next click comes back here. pc-sessions.js
// (window.pcSessions) holds the sessions and does every sign-in and sign-out.

/**
 * A session the player holds at pcId's own keyboard (keyring K3c, 3.8 and 8.3): a relay
 * session is the holder's, reached only by Connect, so here it counts as none. Falls back to
 * has() for a mirror without heldAtKeyboard.
 */
export function heldAtKeyboard(pcId, sessions = window.pcSessions) {
    if (!pcId || !sessions) return false;
    if (typeof sessions.heldAtKeyboard === 'function') return sessions.heldAtKeyboard(pcId) === true;
    return !!sessions.has?.(pcId);
}

/** The held session at pcId as the keyboard sees it: null for a relay (K3c). */
function keyboardSession(pcId, sessions = window.pcSessions) {
    return heldAtKeyboard(pcId, sessions) ? (sessions?.get?.(pcId) || null) : null;
}

/** True for a sign-in PC object (not a door). */
export function isLoginPc(lockable, type = 'item') {
    return type !== 'door' && lockable?.scenarioData?.lockType === 'login';
}

/** PCs whose desktop open is waiting on the foothold's view fetch (N-C2). */
const pendingRemoteOpens = new Set();

/**
 * A click on a world PC the player holds a technique session on opens its desktop through the
 * session's foothold (core plan 5.4): the trip the network view uses, no sign-in screen, no
 * password. True when it did. A network-view row (scenarioData.remote) is already mid-trip and
 * keeps its own path; so does a PC with any other session, or none.
 */
function openRemoteViewIfHeld(lockable) {
    const data = lockable?.scenarioData;
    if (!data?.id || data.remote) return false;
    if (!window.pcSessions?.remoteViewFoothold?.(data.id)) return false;
    if (typeof window.networkLinks?.openSession !== 'function') return false;
    // The desktop closes back to the world, where the click came from: nothing more to reopen
    const open = () => window.networkLinks.openSession(data.id, { returnTo: () => {}, toWorld: true });
    const footholdId = window.pcSessions.remoteViewFoothold(data.id);
    const links = window.networkLinks;
    // After a reload no view of this foothold is held yet: the taskbar's Switch user reads the host's row in it
    // (pcSessions.canSwitchUser), so fetch it first. A foothold the server no longer holds takes today's path.
    if (typeof links.lastView === 'function' && typeof links.view === 'function' && !links.lastView(footholdId)) {
        // A second click while this PC's fetch is pending starts nothing (N-C2)
        if (pendingRemoteOpens.has(data.id)) return true;
        pendingRemoteOpens.add(data.id);
        Promise.resolve().then(() => links.view(footholdId)).catch(() => null).then((out) => {
            pendingRemoteOpens.delete(data.id);
            if (out?.ok === false && out.reason === 'gone') openLoginPc(lockable);
            else open();
        });
        return true;
    }
    open();
    return true;
}

/** Open a sign-in PC: its desktop when the client holds a session there, else the sign-in screen. */
export function openLoginPc(lockable) {
    const pcId = lockable?.scenarioData?.id;
    // A host with no screen (slice 9.3a, 3.4) is signed in to only over the network
    if (isHeadlessHost(lockable)) {
        showHeadlessObservations(lockable);
        return;
    }
    if (openRemoteViewIfHeld(lockable)) return;
    // A locked session (UI slice 6) stays held, but opens the sign-in screen (account
    // pre-chosen), not the desktop: the player re-enters the password to continue.
    if (pcId && heldAtKeyboard(pcId) && !window.pcSessions?.isLocked?.(pcId)) {
        openLoginDesktop(lockable);
    } else {
        openLoginSignIn(lockable);
    }
}

// ── Remote sign-in (slice 9.3a, ACCESS_MODEL_SLICE_9_3_PLAN.md 4.3 and 4.4) ──────
// A host row of the network view becomes a "remote lockable": the same shape a sign-in PC
// sprite has, with scenarioData.remote = { footholdId }. openLoginSignIn and the desktop
// (container-minigame.js) read `remote` and behave remotely: no GET /login_accounts and
// no tiles, the foothold on the sign-in and on every desktop fetch, and every close
// reported to window.networkLinks.landed, which owns the way back (4.3, "Getting back").

/** True for a sign-in object with no screen of its own (`headless: true`) seen at its room. */
export function isHeadlessHost(lockable) {
    const data = lockable?.scenarioData;
    return data?.lockType === 'login' && data.headless === true && !data.remote;
}

/** A click on a headless host shows its observations and nothing else (3.4). */
async function showHeadlessObservations(lockable) {
    const data = lockable?.scenarioData || {};
    let obs = data.observations || '';
    try {
        const { resolveObjectField } = await import('../utils/conditional-text.js');
        obs = resolveObjectField(data, 'observations', '') || '';
    } catch (e) { /* unresolved base observations */ }
    window.gameAlert?.(obs || 'It has no screen or keyboard.', 'info', data.name || 'Device', 4000);
}

/**
 * The lockable for a host row of the network view (4.4): `row` is a GET /network host
 * entry ({ id, name, host, sprite, ... }) or anything with an id, name and host.
 */
export function remoteLockable(row, footholdId) {
    const sprite = row?.sprite || 'pc_desktop';
    return {
        scenarioData: {
            id: row?.id, name: row?.name || row?.host || row?.id, host: row?.host || null,
            ...(typeof row?.domain === 'string' ? { domain: row.domain } : {}),
            type: 'pc', sprite, lockType: 'login', locked: true, loginPicker: false,
            remote: { footholdId }
        },
        name: sprite,
        texture: { key: sprite },
        objectId: `remote_${row?.id}`
    };
}

/** The host row for pcId from the last view fetched for this foothold, else what the session knows. */
function remoteRowFor(pcId, footholdId) {
    const view = window.networkLinks?.lastView?.(footholdId);
    const hosts = [...(view?.hosts || []), ...(view?.networks || []).flatMap(n => n?.hosts || [])];
    const row = hosts.find(h => h?.id === pcId);
    if (row) return row;
    const s = window.pcSessions?.get?.(pcId);
    return { id: pcId, name: s?.host || pcId, host: s?.host || null };
}

/** The remote sign-in screen for a host row of the view (4.4). */
export function openRemoteSignIn(hostRow, footholdId) {
    return openLoginSignIn(remoteLockable(hostRow, footholdId));
}

/**
 * Connect's refused sign-in (keyring K3b, plan 8.2 step 8): the target's remote sign-in screen
 * over the foothold Connect used, with the account and the credential chosen and the refusal
 * (a saved connection's kindRefused or lockout) shown as on the screen itself (8.1).
 */
export function openCredentialSignIn({ pcId, host = null, footholdId, fromPcId = null, fromHost = null, username = null, refusal = null } = {}) {
    // K4: a refusal by a desktop route opens the screen reached from that desktop
    if (pcId && !footholdId && fromPcId) {
        return openLoginSignIn(fromLockable(pcId, fromPcId, { host, fromHost }), { connect: { username, refusal } });
    }
    if (!pcId || !footholdId) return undefined;
    const row = remoteRowFor(pcId, footholdId);
    return openLoginSignIn(remoteLockable({ ...row, host: row?.host || host, name: row?.name || host || pcId }, footholdId),
        { connect: { username, refusal } });
}

/**
 * The lockable of a relay desktop (keyring K3c, 8.3): the PC's own sprite shape with
 * remote: { relay: true }. Not a network screen: no foothold and no view to land on.
 */
export function relayLockable(pcId) {
    const s = window.pcSessions?.get?.(pcId);
    const pc = findPcObject(pcId);
    const sprite = pc?.sprite || pc?.texture || 'pc_desktop';
    const host = s?.host || pc?.host || null;
    return {
        scenarioData: {
            id: pcId, name: pc?.name || host || pcId, host, type: 'pc', sprite, lockType: 'login', locked: true, loginPicker: false,
            remote: { relay: true }
        },
        name: sprite,
        texture: { key: typeof sprite === 'string' ? sprite : 'pc_desktop' },
        objectId: `relay_${pcId}`
    };
}

/**
 * The lockable of a desktop reached from another PC's desktop (keyring K4, plan 3.7): the
 * PC's own sprite shape with remote: { fromPcId, fromHost }. fromHost is the session's own
 * (the server sends it), else the source session's host, else the source PC's name.
 */
export function fromLockable(pcId, fromPcId, { host: hostHint = null, fromHost: fromHostHint = null } = {}) {
    const sessions = window.pcSessions;
    const s = sessions?.get?.(pcId);
    const pc = findPcObject(pcId);
    const src = findPcObject(fromPcId);
    const sprite = pc?.sprite || pc?.texture || 'pc_desktop';
    const host = s?.host || pc?.host || hostHint || null;
    const fromHost = fromHostHint || s?.fromHost || sessions?.get?.(fromPcId)?.host || src?.host || src?.name || fromPcId;
    return {
        scenarioData: {
            id: pcId, name: pc?.name || host || pcId, host, type: 'pc', sprite, lockType: 'login', locked: true, loginPicker: false,
            remote: { fromPcId, fromHost }
        },
        name: sprite,
        texture: { key: typeof sprite === 'string' ? sprite : 'pc_desktop' },
        objectId: `from_${fromPcId}_${pcId}`
    };
}

/**
 * A held session's desktop reached from fromPcId's desktop (K4): Connect, the network view and
 * a folder's close open it. Returns false with no pc or source.
 */
export function openFromDesktop(pcId, fromPcId, fromHost = null) {
    if (!pcId || !fromPcId) return false;
    openLoginDesktop(fromLockable(pcId, fromPcId, { fromHost }));
    return true;
}

/** The scenario's own object for pcId, from the loaded scenario's rooms, or null. */
function findPcObject(pcId) {
    const rooms = window.gameScenario?.rooms || {};
    for (const room of Object.values(rooms)) {
        const found = (Array.isArray(room?.objects) ? room.objects : []).find(o => o?.id === pcId);
        if (found) return found;
    }
    return null;
}

/**
 * A held relay session's desktop (K3c, 8.3): Connect on an accepted invite opens it, and
 * Connect again reaches it (the network view never lists it). Returns false with no relay held.
 */
export function openRelayDesktop(pcId) {
    if (!pcId || !window.pcSessions?.isRelay?.(pcId)) return false;
    openLoginDesktop(relayLockable(pcId));
    return true;
}

/**
 * A held remote session's desktop, through its foothold (network-links.js calls this from
 * the view and from openSession; it starts no trip of its own).
 */
export function openRemoteDesktop(pcId, footholdId) {
    // K4: a session held by a desktop route has no foothold; it opens from its source
    const held = window.pcSessions?.get?.(pcId);
    if (held?.remote === true && !held.footholdId && held.fromPcId) {
        openFromDesktop(pcId, held.fromPcId);
        return;
    }
    openLoginDesktop(remoteLockable(remoteRowFor(pcId, footholdId), footholdId));
}

/**
 * The remote screen's Captured sign-ins (4.4): the player's captures whose target the
 * server lists in `accounts` of GET /capture_secrets (a missing map is {}), with the
 * password only when `secrets` has it. A form filler; the server checks the password.
 */
async function remoteCapturedSignIns() {
    let captures = {};
    try {
        const { readCaptures } = await import('./captures.js');
        captures = readCaptures(window.gameState?.globalVariables);
    } catch (e) { return { list: [], failed: false }; }
    if (!captures || Object.keys(captures).length === 0) return { list: [], failed: false };
    const api = window.ApiClient || window.APIClient;
    let answer = null;
    try {
        try { await window.stateSync?.syncConfirmed?.(); } catch (e) { /* ask anyway */ }
        answer = api?.get ? await api.get('/capture_secrets') : null;
    } catch (e) {
        // Captures held but not loaded: the screen says so rather than "none yet" (2b0 R2 n1)
        console.warn('Could not load the captured sign-ins', e);
        return { list: [], failed: true };
    }
    const accounts = answer && typeof answer.accounts === 'object' && answer.accounts ? answer.accounts : {};
    const secrets = answer && typeof answer.secrets === 'object' && answer.secrets ? answer.secrets : {};
    const list = window.capturedSignIns;
    return { list: typeof list === 'function' ? list(captures, accounts, secrets) : [], failed: false };
}

/**
 * The keyring entries a sign-in screen may show (credential keyring K3a, plan 8.1): only in a
 * scenario that declares credentials (the bootstrap's credentialsDeclared). keyring.js loads by
 * dynamic import, as captures.js does, so no harness copy list grows. Resolves to
 * { declared, list, failed }; never throws.
 */
export async function keyringForScreen(pcId, { foothold = null, from = null } = {}) {
    if (window.gameScenario?.credentialsDeclared !== true) return { declared: false, list: [], failed: false };
    try {
        const { getKeyring, SCREEN_FOOTHOLD, SCREEN_KEYBOARD } = await import('./keyring.js');
        const keyring = getKeyring();
        try { await window.stateSync?.syncConfirmed?.(); } catch (e) { /* ask anyway */ }
        // K4: a screen reached from another desktop asks with from and shows as a remote screen
        const route = foothold ? { foothold } : (from ? { from } : {});
        const entries = await keyring.fetch(pcId, route);
        return {
            declared: true,
            list: keyring.screenEntries(entries, { pcId, screen: (foothold || from) ? SCREEN_FOOTHOLD : SCREEN_KEYBOARD, foothold: route.foothold || null }),
            failed: false
        };
    } catch (e) {
        console.warn('Could not load the keyring', e);
        return { declared: true, list: [], failed: true };
    }
}

// The longest a remote sign-in screen shows only "Checking..." (2b0 R2 m1): the sync wait
// before /capture_secrets can retry for about 8 s and the fetch has no timeout of its own, so
// after this the typed form shows as for an empty list, and a late list adds its tiles.
export const REMOTE_CAPTURES_WAIT_MS = 3000;

// A switched-off PC at its own keyboard (user decision q72)
export const PC_OFF_TEXT = 'This PC is off.';
// The longest a click on a PC with an offWhen waits for the globals sync (as the network view)
export const PC_OFF_SYNC_WAIT_MS = 3000;

/**
 * Is this sign-in PC switched off: its office-life object-level `offWhen` (a global name, or
 * { name: value }, all to match) holds on the client's globals? The server judges the same
 * field on its own copy (Game#host_service_off?). Exported for tests.
 */
export function pcSwitchedOff(data, globals = (typeof window !== 'undefined' && window.gameState?.globalVariables) || {}) {
    const cond = data?.offWhen;
    if (cond === undefined || cond === null || cond === false || cond === '') return false;
    const g = globals || {};
    if (typeof cond === 'string') return !!g[cond];
    if (typeof cond === 'object') {
        // An empty object is "no condition" (matches Ruby off_when_present?), so it never holds.
        const pairs = Object.entries(cond);
        return pairs.length > 0 && pairs.every(([name, value]) => g[name] === value);
    }
    return false;
}

/**
 * The NPC using sign-in PC pcId now, or null: its owner when present, else anybody else at it
 * (9.2 H, 6.4: a borrower at a hot desk). workstationState.presence; null without it.
 */
export function pcUserAt(pcId) {
    const ws = typeof window !== 'undefined' ? window.workstationState : null;
    if (!pcId || !ws?.presence) return null;
    const { ownerId, present, userId = null } = ws.presence(pcId) || {};
    return ownerId && present ? ownerId : (userId || null);
}

/**
 * Who stops the player using this sign-in PC, or null: a PC that would say "<name> is using
 * this PC." on a click (step 1 of interactLoginPc). A headless host and a switched-off PC say
 * something else first, so they answer null. A far tap on the PC (game.js) asks this before
 * walking, so the player is told at once instead of walking into the seated owner.
 */
export function pcInUseBy(lockable) {
    const data = lockable?.scenarioData || {};
    if (data.lockType !== 'login' || !data.id) return null;
    if (isHeadlessHost(lockable) || pcSwitchedOff(data)) return null;
    return pcUserAt(data.id);
}

/**
 * "<name> is using this PC." with the PC's resolved observations, as a toast, and the
 * pc_in_use record (pcSessions.inUseShown). The only place that text is written.
 */
export async function showPcInUse(lockable, userAt = pcInUseBy(lockable)) {
    const data = lockable?.scenarioData || {};
    if (!userAt) return false;
    const owner = window.npcManager?.getNPC?.(userAt);
    const name = owner?.displayName || userAt;
    let obs = data.observations || '';
    try {
        const { resolveObjectField } = await import('../utils/conditional-text.js');
        obs = resolveObjectField(data, 'observations', '') || '';
    } catch (e) { /* unresolved base observations */ }
    // The toast is plain text by default, so the name and observations go in unescaped
    // (escaping here as well would show "&lt;" on screen)
    const message = obs ? `${name} is using this PC.\n${obs}` : `${name} is using this PC.`;
    window.gameAlert?.(message, 'info', data.name || 'PC', 4000);
    window.pcSessions?.inUseShown?.(data.id, userAt);
    return true;
}

/**
 * A click on a sign-in PC (access model 5.4, "The interaction at a sign-in PC"):
 *   0. a headless host (slice 9.3a): its observations, and stop;
 *   0b. switched off (offWhen holds, q72): "This PC is off.", and stop. A session
 *      held there is kept. A PC that has an offWhen but is on first sends the globals (at
 *      most PC_OFF_SYNC_WAIT_MS), so a switch flipped back on a moment ago is known;
 *   1. owned and the owner present: "<owner> is using this PC", then the PC's resolved
 *      observations, and stop (no workstation event; pc_in_use for task mappings);
 *   2. a session held here: the desktop;
 *   3. workstationState.onInteract: 'accessed' claims the owner's session through
 *      pc-sessions.js (the desktop on success, the sign-in screen on a refusal); anything
 *      else ('locked', 'signin', 'attended' from a race with step 1, null) the sign-in screen.
 * Resolves to what it did: 'headless' | 'off' | 'in_use' | 'remote_view' | 'desktop' | 'claimed' | 'claim_refused' | 'signin'.
 */
export async function interactLoginPc(lockable) {
    const data = lockable?.scenarioData || {};
    const pcId = data.id;
    if (!pcId) return 'none';
    if (isHeadlessHost(lockable)) {
        await showHeadlessObservations(lockable);
        return 'headless';
    }
    if (pcSwitchedOff(data)) {
        window.gameAlert?.(PC_OFF_TEXT, 'info', data.name || 'PC', 3000);
        window.eventDispatcher?.emit?.('pc_off_shown', { pcId });
        return 'off';
    }
    if (data.offWhen !== undefined) {
        let timer;
        try {
            const synced = Promise.resolve(window.stateSync?.sync?.()).catch(() => false);
            await Promise.race([synced, new Promise(r => { timer = setTimeout(r, PC_OFF_SYNC_WAIT_MS); })]);
        } catch (e) { /* the server judges it anyway */ }
        clearTimeout(timer);
    }
    const ws = window.workstationState;
    const sessions = window.pcSessions;
    const userAt = pcUserAt(pcId);
    if (userAt) {
        await showPcInUse(lockable, userAt);
        return 'in_use';
    }
    if (openRemoteViewIfHeld(lockable)) return 'remote_view';
    if (heldAtKeyboard(pcId, sessions)) {
        // A locked session (UI slice 6): the sign-in screen with the account pre-chosen, not
        // the desktop and never a claim (the player already holds the session here).
        if (sessions?.isLocked?.(pcId)) {
            openLoginSignIn(lockable, { reason: 'locked' });
            return 'signin';
        }
        openLoginDesktop(lockable);
        return 'desktop';
    }
    let answer = null;
    if (ws?.onInteract) {
        try { answer = ws.onInteract(pcId); } catch (e) { console.warn('workstationState.onInteract failed', e); }
    }
    if (answer === 'accessed' && sessions?.claim) {
        // 9.2 H (6.4): a guest left the session open at an unowned PC: a guest claim
        const guestId = ws?.guestOf ? ws.guestOf(pcId) : null;
        const r = guestId ? await sessions.claim(pcId, { as: 'guest' }) : await sessions.claim(pcId);
        if (r?.ok) {
            openLoginDesktop(lockable);
            return 'claimed';
        }
        if (r?.reason === 'displaced') {
            // An NPC sat down while the claim was answered (review R1 m4): its name is author text
            window.gameAlert?.(r.message, 'info', data.name || 'PC', 4000, { plainText: true });
            return 'in_use';
        }
        if (r?.reason === 'owner_returned') {
            // The owner sat back down while the claim was answered: as step 1, no screen
            // (the owner's name is author text: plain text, review R2 n4)
            window.gameAlert?.(r.message, 'info', data.name || 'PC', 4000, { plainText: true });
            return 'in_use';
        }
        if (r?.reason === 'auto_locked') {
            // The screen locked while the claim was answered: a locked screen is the sign-in
            // screen, as a click after the lock would find
            window.gameAlert?.(r.message, 'info', data.name || 'PC', 4000, { plainText: true });
            openLoginSignIn(lockable, { reason: 'locked' });
            return 'signin';
        }
        // A refused guest claim: the server timed the guest out on wall time (review R2 server
        // m1), so the screen is locked here too and the next click sends no claim. Only a real
        // refusal locks: a 5xx, 403 or network failure keeps the guest record (review R3 m1),
        // and only the guest that was claimed is dropped (review R3 n1)
        if (r?.serverReason === 'off') {
            // The server says the PC is off though the client thought it on (review R3 nit 4):
            // say so once, and open no sign-in screen (it would only be refused the same way)
            window.gameAlert?.(PC_OFF_TEXT, 'info', data.name || 'PC', 3000);
            return 'off';
        }
        if (guestId && r?.reason === 'refused') ws?.guestClaimRefused?.(pcId, guestId);
        else if (guestId && r?.message) window.gameAlert?.(r.message, 'info', data.name || 'PC', 4000, { plainText: true });
        openLoginSignIn(lockable, { reason: 'claim_refused' });
        return 'claim_refused';
    }
    openLoginSignIn(lockable, { reason: answer || 'direct' });
    return 'signin';
}

/** The desktop for the current session (container-minigame fetches it from the server). */
export function openLoginDesktop(lockable) {
    if (typeof window.startContainerMinigame === 'function') {
        window.startContainerMinigame(lockable, null, false, true);
    } else {
        console.error('Container minigame not available for the sign-in desktop');
    }
}

/** S5c: a PC's `domain` when it is a non-blank string, else null. Shown through escapeHtml only. */
export function domainOf(data) {
    return typeof data?.domain === 'string' && data.domain.trim() ? data.domain.trim() : null;
}

/**
 * The sign-in screen: the password minigame in sign-in mode, with the account tiles
 * refreshed from GET /login_accounts every time it opens (5.3: "known" changes as the
 * player explores). `switching`: opened from the desktop's Switch user, so leaving it
 * without a new sign-in returns to the desktop of the session that is still there.
 * The screen has no attempt limit of its own; the server counts failures.
 *
 * A remote lockable (scenarioData.remote, slice 9.3a 4.4) skips GET /login_accounts and
 * shows no tiles and no post-it, whatever the PC's picker; it offers the Captured sign-ins;
 * the sign-in carries the foothold; and its close is reported to networkLinks.landed:
 * signed in, the remote desktop; otherwise the table decides (the desktop of a session
 * still held there, else the view). `remote` ({ footholdId }) asks for the same of a
 * lockable that does not carry it: a remote screen never asks for or shows the sticky note
 * GET /login_accounts serves at the keyboard (slice 9.1, 5.3).
 */
export async function openLoginSignIn(lockable, { switching = false, reason = undefined, remote: remoteOpt = null, connect = null } = {}) {
    const data = lockable?.scenarioData || {};
    const pcId = data.id;
    if (!pcId) return;
    const sessions = window.pcSessions;
    // K4: a desktop route ({ fromPcId }) is remote too
    const isRemote = (r) => !!r && (!!r.footholdId || !!r.fromPcId);
    const remote = isRemote(data.remote) ? data.remote : (isRemote(remoteOpt) ? remoteOpt : null);
    if (remote) {
        const route = remote.footholdId ? { footholdId: remote.footholdId }
            : { fromPcId: remote.fromPcId, fromHost: remote.fromHost || null };
        const remoteLockableFor = isRemote(data.remote) ? lockable : { ...lockable, scenarioData: { ...data, remote: route } };
        return openRemoteSignInScreen(remoteLockableFor, { switching, reason, connect });
    }
    let tiles = Array.isArray(data.loginAccounts) ? data.loginAccounts : [];
    // The sticky note (slice 9.1, 5.3): a written-down password comes only in this
    // answer, at the desk, and is never written onto the object's data, so each open asks
    // again. Else the PC's own authored note, else none.
    let servedNote = '';
    const apiClient = window.ApiClient || window.APIClient;
    // Keyring K3a (8.1): in a scenario with credentials, GET /keyring goes alongside
    // /login_accounts under the remote screen's cap, with a late redraw
    const declared = window.gameScenario?.credentialsDeclared === true;
    const keyringStarted = Date.now();
    const keyringP = declared ? keyringForScreen(pcId) : null;
    let accountsFailed = false;
    if (apiClient?.loginAccounts && window.breakEscapeConfig?.gameId) {
        try {
            const answer = await apiClient.loginAccounts(pcId);
            if (Array.isArray(answer?.loginAccounts)) {
                tiles = answer.loginAccounts;
                data.loginAccounts = tiles;
            }
            if (typeof answer?.postitNote === 'string' && answer.postitNote) servedNote = answer.postitNote;
        } catch (error) {
            if (error?.status === 403 && error?.body?.reason === 'off') {
                // The server holds the PC switched off (q72): no sign-in screen
                window.gameAlert?.(PC_OFF_TEXT, 'info', data.name || 'Sign in', 3000);
                return;
            }
            if (error?.status === 403 || error?.status === 404) {
                window.gameAlert?.("This PC can't be reached", 'error', data.name || 'Sign in', 3000);
                return;
            }
            console.warn('Could not refresh the account tiles; using the room data', error);
            accountsFailed = true;
        }
    }
    // The player's Captured sign-ins, as the remote screen offers them (same /capture_secrets
    // reveal; nothing without a proven capture). Under the same cap as the keyring, then a late redraw.
    const capturedStarted = Date.now();
    const capturedP = remoteCapturedSignIns();
    let capturedNow = null;
    {
        const left = Math.max(0, REMOTE_CAPTURES_WAIT_MS - (Date.now() - capturedStarted));
        capturedNow = await Promise.race([capturedP, new Promise(r => setTimeout(() => r(null), left))]);
    }
    let keyringNow = null;
    if (keyringP) {
        const left = Math.max(0, REMOTE_CAPTURES_WAIT_MS - (Date.now() - keyringStarted));
        keyringNow = await Promise.race([keyringP, new Promise(r => setTimeout(() => r(null), left))]);
    }

    const framework = window.MinigameFramework;
    if (!framework) {
        console.error('MinigameFramework not available for the sign-in screen');
        return;
    }
    if (!framework.mainGameScene && window.game) framework.init(window.game);

    const picker = data.loginPicker === undefined || data.loginPicker === null ? 'accounts' : data.loginPicker;
    const postitNote = servedNote || data.postitNote || '';
    const showPostit = !!postitNote && data.showPostit !== false;
    sessions?.screenShown?.(pcId, picker === false ? [] : tiles, switching ? 'switch' : reason, showPostit);
    // A locked session (UI slice 6) pre-chooses its own account: the player only re-enters the
    // password. The username is the held session's; the server still checks the password.
    // A relay held here is the holder's (K3c): at the keyboard it is no current session
    const current = keyboardSession(pcId, sessions);
    const keyboardScene = framework.startMinigame('password', null, {
        title: data.name || 'Sign in',
        lockable,
        type: 'item',
        // A route object's preview, held or faded line on the sign-in screen (MCI J2 R1 m1)
        routeInfo: window.__routeInfoOf?.(data) || '',
        routeInfoBind: window.__routeInfoBinderOf?.(data) || null,
        signIn: {
            pcId,
            pcName: data.name || pcId,
            // S5c: the PC's domain, author text, shown as text only (null when it has none)
            domain: domainOf(data),
            picker,
            tiles: picker === false ? [] : tiles,
            captured: capturedNow && Array.isArray(capturedNow.list) ? capturedNow.list : [],
            current,
            preselect: current && current.locked ? current.username : null,
            // Belt and braces: screenEntries already limits the keyboard to passwords; this keeps it so
            ...(keyringNow ? { keyring: keyringNow.list.filter(e => e.kind === 'password'), keyringFailed: keyringNow.failed, accountsFailed } : {})
        },
        postitNote,
        showPostit,
        requiresKeyboardInput: true,
        onComplete: (success) => {
            const signedIn = heldAtKeyboard(pcId, sessions);
            if ((success && signedIn) || (switching && signedIn)) {
                openLoginDesktop(lockable);
            }
        }
    });
    // A captured list later than the cap redraws the open screen in place
    if (!capturedNow) {
        const late = await capturedP;
        const scene = keyboardScene || framework.currentMinigame;
        if (scene && framework.currentMinigame === scene && typeof scene.setCapturedSignIns === 'function') {
            scene.setCapturedSignIns({ captured: late.list });
        }
    }
    // A keyring answer later than the cap redraws the open screen in place (K3a 8.1)
    if (keyringP && !keyringNow) {
        const late = await keyringP;
        const scene = keyboardScene || framework.currentMinigame;
        if (scene && framework.currentMinigame === scene && typeof scene.setKeyringEntries === 'function') {
            scene.setKeyringEntries({ keyring: late.list, keyringFailed: late.failed, accountsFailed });
        }
    }
}

/** The remote half of openLoginSignIn (4.4): no tiles, the foothold, and the way back (4.3). */
async function openRemoteSignInScreen(lockable, { switching = false, reason = undefined, connect = null } = {}) {
    const data = lockable.scenarioData;
    const pcId = data.id;
    const footholdId = data.remote.footholdId || null;
    // K4: a screen reached from another desktop names its source instead of a foothold
    const fromPcId = !footholdId && data.remote.fromPcId ? data.remote.fromPcId : null;
    const fromHost = fromPcId ? (data.remote.fromHost || null) : null;
    const sessions = window.pcSessions;

    // The screen starts at once, replacing the view or desktop that opened it, and its
    // Captured sign-ins fill in when /capture_secrets answers (review R1 minor 1): no wait
    // with the opener still on screen, and no request before the screen exists.
    const framework = window.MinigameFramework;
    if (!framework) {
        console.error('MinigameFramework not available for the sign-in screen');
        return;
    }
    if (!framework.mainGameScene && window.game) framework.init(window.game);

    const linkName = footholdId ? (window.networkLinks?.get?.(footholdId)?.name || null) : null;
    const hostLabel = data.host || data.name || pcId;
    // The PC tiles shown go to sessions.screenShown once the server answers (plan item 5), with
    // the server-fetched tiles, never [] as the opener did.
    // The current session, unless it is a claim: an unlocked screen is not offered over
    // the network (4.3), and a remote sign-in replaces it as a keyboard one would
    const held = keyboardSession(pcId, sessions);
    const scene = framework.startMinigame('password', null, {
        title: data.name || 'Sign in',
        lockable,
        type: 'item',
        // A route object's preview, held or faded line on the sign-in screen (MCI J2 R1 m1)
        routeInfo: window.__routeInfoOf?.(data) || '',
        routeInfoBind: window.__routeInfoBinderOf?.(data) || null,
        signIn: {
            pcId,
            pcName: data.host && data.name && data.host !== data.name ? `${data.name} (${data.host})` : hostLabel,
            picker: false,
            tiles: [],
            domain: domainOf(data),
            current: held && held.via !== 'claim' ? held : null,
            // A locked held session pre-chooses its own account, as the local screen does; a
            // refused Connect (K3b) pre-chooses the credential's account and shows the refusal
            preselect: connect?.username || (held && held.via !== 'claim' && held.locked ? held.username : null),
            ...(connect?.refusal ? { connectRefusal: { ...connect.refusal } } : {}),
            remote: fromPcId ? { footholdId: null, fromPcId, fromHost, linkName: null } : { footholdId, linkName },
            host: hostLabel,
            captured: [],
            capturedLoading: true
        },
        postitNote: '',
        showPostit: false,
        requiresKeyboardInput: true,
        onComplete: (success) => {
            const signedIn = heldAtKeyboard(pcId, sessions) && sessions.get(pcId)?.via !== 'claim';
            const links = window.networkLinks;
            if (success && signedIn) {
                links?.landed?.('signin', 'handover', { pcId, host: hostLabel });
                openLoginDesktop(lockable);
                return;
            }
            const landing = links?.landed?.('signin', 'close', { pcId, host: hostLabel });
            // No trip running (a screen opened outside the network screens): as at the keyboard
            if ((!landing || landing.landing === 'none') && switching && signedIn) openLoginDesktop(lockable);
        }
    });
    // The two fetches under one cap (credential keyring plan 5.2, K0): GET /login_accounts (the
    // PC's own tiles, picker, headless, remoteScreen) and GET /capture_secrets (the captured
    // sign-ins). Until both answer or the cap passes, the screen shows "Checking..." with no form
    // and no focus; after the cap it shows the Other user form and "Still checking for accounts...",
    // and each late answer redraws the merged row in place, keeping focus and typed text.
    const api = window.ApiClient || window.APIClient;
    const stillOpen = () => !!scene && framework.currentMinigame === scene && typeof scene.setRemoteAccounts === 'function';
    const fetchRemoteAccounts = async () => {
        try {
            const answer = api?.loginAccounts ? await api.loginAccounts(pcId, fromPcId ? { from: fromPcId } : { foothold: footholdId }) : null;
            return {
                ok: true,
                picker: answer?.loginPicker ?? 'accounts',
                headless: !!answer?.headless,
                remoteScreen: answer?.remoteScreen,
                host: answer?.host || hostLabel,
                // S5c: the server sends the PC's domain on this answer (a host row of the view carries none)
                domain: domainOf(answer),
                tiles: Array.isArray(answer?.loginAccounts) ? answer.loginAccounts : []
            };
        } catch (error) {
            // A 403 or 422 closes the screen with the shared remote strings (plan 5.2, 8.5)
            if (error?.status === 422 && error?.body?.remoteBlocked) return { close: 'remoteBlocked' };
            if (error?.status === 403 && error?.body?.reason === 'not_responding') return { close: 'not_responding' };
            if (error?.status === 403 || error?.status === 404) return { close: 'unreachable' };
            // Any other failure: the accounts could not be loaded (the state line names the host)
            console.warn('Could not load the remote account tiles', error);
            return { ok: true, failed: true, host: hostLabel, tiles: [] };
        }
    };

    let loginAns = null, captureAns = { list: [], failed: false }, keyringAns = { list: [], failed: false };
    // Keyring K3a (8.1): the third list under the same cap, only with credentials declared
    const keyringWanted = window.gameScenario?.credentialsDeclared === true;
    let loginDone = false, captureDone = false, keyringDone = !keyringWanted, capFired = false, closed = false, shown = false;

    const closeScreen = (kind) => {
        if (closed) return;
        closed = true;
        const msg = kind === 'remoteBlocked' ? remoteOffMessage(hostLabel)
            : (kind === 'not_responding' ? notRespondingMessage(hostLabel) : unreachableMessage(hostLabel));
        // The player already left this screen: no toast over the view they returned to
        if (!stillOpen()) return;
        window.gameAlert?.(msg, 'error', data.name || 'Sign in', 3000);
        scene.closeByPlayer?.();
    };

    const paint = () => {
        if (closed || !stillOpen()) return;
        const both = loginDone && captureDone && keyringDone;
        if (!both && !capFired) return; // keep "Checking..." until both answer or the cap passes
        scene.setRemoteAccounts({
            // A failed answer sends no picker: the screen keeps every captured sign-in visible
            ...(loginDone ? {
                ...(loginAns.failed ? {} : { picker: loginAns.picker }),
                headless: loginAns.headless, remoteScreen: loginAns.remoteScreen,
                host: loginAns.host, tiles: loginAns.tiles, accountsFailed: !!loginAns.failed,
                ...(loginAns.domain ? { domain: loginAns.domain } : {})
            } : { accountsFailed: false }),
            captured: captureAns.list,
            capturedFailed: captureAns.failed,
            ...(keyringWanted ? { keyring: keyringAns.list, keyringFailed: keyringAns.failed } : {}),
            accountsPending: !loginDone,
            capturedPending: !captureDone,
            pending: !both
        });
        // pc_signin_shown fires once the screen has laid out with the server's answer, with the
        // tiles the row actually shows (never the ones the merge dropped), and never after a close
        if (loginDone && !shown) {
            shown = true;
            sessions?.screenShown?.(pcId, scene.signInState?.tiles || [], switching ? 'switch' : (reason || 'remote'), false);
        }
    };

    const cap = setTimeout(() => { capFired = true; paint(); }, REMOTE_CAPTURES_WAIT_MS);

    const loginP = fetchRemoteAccounts().then((a) => {
        if (a.close) { clearTimeout(cap); closeScreen(a.close); return; }
        loginAns = a;
        loginDone = true;
        if (loginDone && captureDone && keyringDone) clearTimeout(cap);
        paint();
    });
    const captureP = remoteCapturedSignIns().then((c) => {
        captureAns = { list: Array.isArray(c?.list) ? c.list : [], failed: !!c?.failed };
        captureDone = true;
        if (loginDone && captureDone && keyringDone) clearTimeout(cap);
        paint();
    });
    const keyringP = keyringWanted ? keyringForScreen(pcId, fromPcId ? { from: fromPcId } : { foothold: footholdId }).then((k) => {
        keyringAns = { list: Array.isArray(k?.list) ? k.list : [], failed: !!k?.failed };
        keyringDone = true;
        if (loginDone && captureDone && keyringDone) clearTimeout(cap);
        paint();
    }) : Promise.resolve();
    await Promise.allSettled([loginP, captureP, keyringP]);
    clearTimeout(cap);
}

// Opening an unlocked container (a PC, bag, safe, folder) waits on POST /unlock. A second tap
// on the same object meanwhile does nothing, and a slow answer gets an "Opening..." caption.
export const OPEN_PENDING_GRACE_MS = 300;
// The request has no timeout of its own: after this the object can be tried again
export const OPEN_PENDING_LIMIT_MS = 15000;
const openingNow = new WeakMap(); // lockable -> its attempt in flight
const bleAskedAt = new WeakMap(); // BLE lockable -> when its request went out

// Ask the server about a target the client sees as unlocked, then open it. Doors share the
// request and the refusal lines, not the guard, caption or time limit.
function verifyAndOpen(lockable, type) {
    const tracked = type === 'item';
    const attempt = {};
    const room = window.currentPlayerRoom;
    let stepsSeen = window.lockStep?.runCount?.();
    let abandoned = false;
    let caption = null;
    let grace = null;
    let limit = null;
    const dropCaption = () => {
        clearTimeout(grace);
        if (caption) window.clearOpeningCaption?.(caption);
        caption = null;
    };
    const done = () => {
        dropCaption();
        clearTimeout(limit);
        if (openingNow.get(lockable) === attempt) openingNow.delete(lockable);
    };
    const failedToVerify = () => {
        noAnswerAlert(NOT_LOCKED_NO_ANSWER);
        lockable.onOpenSettled?.();
        if (type === 'door') window.doorWalkCancel?.(lockable);
    };
    if (tracked) {
        openingNow.set(lockable, attempt);
        grace = setTimeout(() => { caption = window.showOpeningCaption?.(lockable, room); }, OPEN_PENDING_GRACE_MS);
        const expire = () => {
            // a second step has started since the last look, or its pane is still up: give it
            // another spell. runCount is global, so someone else's pane only delays the release.
            const steps = window.lockStep?.runCount?.();
            if (steps !== stepsSeen || window.lockStep?.paneState?.()) {
                stepsSeen = steps;
                dropCaption();
                limit = setTimeout(expire, OPEN_PENDING_LIMIT_MS);
                return;
            }
            abandoned = true;
            done();
            failedToVerify();
        };
        limit = setTimeout(expire, OPEN_PENDING_LIMIT_MS);
    }

    notifyServerUnlock(lockable, type, 'unlocked').then(serverResponse => {
        if (abandoned) {
            // A late answer is ignored, unless the player has just passed a second-step pane for
            // it and no newer attempt or other screen holds the way
            if (!(serverResponse?.success && serverResponse.afterSecondStep) || openingNow.has(lockable)
                || window.MinigameFramework?.currentMinigame) return;
            openingNow.set(lockable, attempt);
        }
        if (serverResponse && serverResponse.success) {
            // answered: a caption not yet up stays down (the wait left is the usual open delay),
            // and from here the limit only frees the object if the open never finishes
            clearTimeout(grace);
            clearTimeout(limit);
            if (tracked) limit = setTimeout(done, OPEN_PENDING_LIMIT_MS);
            const willOpen = unlockTarget(lockable, type, lockable.layer, serverResponse, { method: 'unlocked', onOpenDone: done });
            if (!willOpen) done();
        } else {
            done();
            if (serverResponse?.networkError) {   // no answer or a 5xx: not a refusal, so no hint
                noAnswerOpening(type);
            } else if (!serverResponse?.secondStepCancelled) {  // S8c: a cancelled second step is silent
                window.gameAlert('Access denied', 'error', 'Error', lockedHintDuration(lockable, 3000, 'Access denied'), refusalOptions(lockable));
            }
            lockable.onOpenSettled?.(); // nothing will open: a desktop hand-over returns at once (fix 7 R1)
            if (type === 'door') window.doorWalkCancel?.(lockable);
        }
    }).catch(error => {
        if (abandoned) return;
        done();
        console.error('Server verification failed:', error);
        failedToVerify();
    });
}

// A lock panel does not start in a fight (lock combat plan section 2): the line, and how often it may show.
export const LOCK_FIGHT_LINE = 'Not with someone on you. Get clear first.';
export const LOCK_FIGHT_TOAST_GAP_MS = 2000;
let lastLockFightToastAt = -Infinity;

/** Tests only: let the next refusal show its toast. */
export function resetLockFightToast() {
    lastLockFightToastAt = -Infinity;
}

/**
 * Called immediately before a lock panel starts. True (and nothing starts) when a hostile is on the
 * player: one within attack range, or one that hit them in the last few seconds and is still up
 * (player-damage-interrupt.js fightRefusesLock, read through window so this file keeps its imports).
 * Never in a scenario with attacks off, nor on a lock authored combatOpen: true (a door's comes from
 * the room it leads into, doors.js doorProperties; an object's from its own data). A refusal shows one
 * info toast at most every LOCK_FIGHT_TOAST_GAP_MS and calls onOpenSettled, so a desktop hand-over
 * returns at once. It sends nothing to the server.
 */
export function refuseForFight(lockable, type) {
    if (window.gameScenario?.disableAttacks === true) return false;
    if (lockable?.doorProperties?.combatOpen === true || lockable?.scenarioData?.combatOpen === true) return false;
    let refused = false;
    try {
        refused = window.fightRefusesLock?.() === true;
    } catch (err) {
        refused = false;
    }
    if (!refused) return false;
    const now = Date.now();
    if (now - lastLockFightToastAt >= LOCK_FIGHT_TOAST_GAP_MS) {
        lastLockFightToastAt = now;
        // immediate: a short screen shows one toast at a time, and this answer waited about 4.5 s behind
        // the "Tap Punch to fight" hint, so the tap seemed to do nothing. feedback: never replayed late.
        window.gameAlert?.(LOCK_FIGHT_LINE, 'info', '', LOCK_FIGHT_TOAST_GAP_MS, { kind: 'feedback', immediate: true });
    }
    try { lockable?.onOpenSettled?.(); } catch (err) { /* the refusal stands */ }
    return true;
}

export function handleUnlock(lockable, type, opts = {}) {
    console.log('UNLOCK ATTEMPT');
    // opts.handshake: the caller (doors.js, its room pre-load) already sent the 'unlocked'
    // request and played the click sound; answer with its response rather than ask again
    if (opts?.handshake) {
        const resp = opts.handshake.response;
        if (resp && resp.success) {
            unlockTarget(lockable, type, lockable.layer, resp, { method: 'unlocked' });
        } else if (resp?.networkError) {
            noAnswerOpening(type);
        } else if (!resp?.secondStepCancelled) {
            window.gameAlert('Access denied', 'error', 'Error', lockedHintDuration(lockable, 3000, 'Access denied'), refusalOptions(lockable));
        }
        if (!resp?.success && type === 'door') window.doorWalkCancel?.(lockable);
        return;
    }
    // A repeat tap while this object is still opening: the first one answers it (no sound, no POST)
    if (type === 'item' && openingNow.has(lockable)) return;
    playUISound('lock');

    // A sign-in PC never goes through unlockTarget (not even with locks disabled): its
    // session opens it (5.3).
    if (isLoginPc(lockable, type)) {
        openLoginPc(lockable);
        return;
    }
    
    // Check if locks are disabled for testing
    if (window.DISABLE_LOCKS) {
        console.log('LOCKS DISABLED FOR TESTING - Unlocking directly');
        unlockTarget(lockable, type, lockable.layer, undefined, { method: 'disabled' });
        return;
    }
    
    // Get lock requirements based on type
    const lockRequirements = type === 'door'
        ? getLockRequirementsForDoor(lockable)
        : getLockRequirementsForItem(lockable);

    // SECURITY: If no lock requirements found, item is unlocked - verify with server
    if (!lockRequirements) {
        console.log('NO LOCK REQUIREMENTS FOUND - ITEM IS UNLOCKED, VERIFYING WITH SERVER');
        window.dropHeldUnlockFeedback?.(lockItemId(lockable)); // a reopen is not an unlock: no late "PIN Accepted", this item only (fix 7 R3)
        verifyAndOpen(lockable, type);
        return;
    }

    // Check if object is locked based on lock requirements
    // Use 'locked' field instead of 'requires' (which is filtered server-side for security)
    const isLocked = lockRequirements.locked !== false;

    // SECURITY: If client thinks door is unlocked, verify with server
    if (!isLocked) {
        console.log('CLIENT SEES UNLOCKED - VERIFYING WITH SERVER');
        window.dropHeldUnlockFeedback?.(lockItemId(lockable)); // a reopen is not an unlock, this item only (fix 7 R3)
        // Call server to verify and grant access
        verifyAndOpen(lockable, type);
        return;
    }
    
    // S8c: a door an NPC has agreed to open (first factor accepted, second step pending) is
    // retried with the npc method in place of the lock-type branch. A cancel is silent but for
    // lockStep's own feedback.
    if (type === 'door' && lockRequirements.secondStep && lockRequirements.npcStepOpener) {
        const opener = lockRequirements.npcStepOpener;
        const roomId = unlockTargetId(lockable, 'door');
        const apiClient = window.ApiClient || window.APIClient;
        // No second step ran for this click: the server already held the approval (the player reloaded
        // after it, or came back to the door), so no pane shows. Say so rather than open silently.
        const stepsBefore = window.lockStep?.runCount?.();
        Promise.resolve().then(() => apiClient.unlock('door', roomId, opener, 'npc', {}, { fromDoor: true }))
            .then(answer => {
                if (answer && answer.success) {
                    if (typeof stepsBefore === 'number' && window.lockStep?.runCount?.() === stepsBefore) {
                        window.gameAlert?.('Approved earlier. The door opens.', 'info', '', 3000);
                    }
                    unlockTarget(lockable, type, lockable.layer, answer, { method: 'npc' });
                    if (window.eventDispatcher) {
                        window.eventDispatcher.emit('door_unlocked_by_npc', { roomId, npcId: opener, source: 'npc', retry: true });
                    }
                } else {
                    window.gameAlert('Access denied', 'error', 'Error', 3000, refusalOptions(lockable));
                }
            })
            .catch(error => {
                if (isSecondStepCancel(error)) {
                    try { window.lockStep?.cancelFeedback?.(error); } catch (e) { /* feedback must not break the door */ }
                    return;
                }
                console.error('Door retry with the NPC failed:', error);
                if (!error?.status || error.status >= 500) { noAnswerAlert(); return; }
                window.gameAlert('Access denied', 'error', 'Error', 3000, refusalOptions(lockable));
            });
        return;
    }

    // The unlock attempt event. This is reached only for a door that is locked, but it
    // fires before the outcome is known, so a player holding the key still triggers it.
    // Lines that should play only on a refusal use door_unlock_failed (emitDoorUnlockFailed).
    // It is emitted once per call, where the branch acts: after a panel's fight check passes
    // (refuseForFight), so a tap refused for a fight emits nothing, or first thing in
    // emitDoorUnlockFailed. Still synchronous within this call, so listeners see today's order.
    const doorAttemptData = (window.eventDispatcher && type === 'door') ? {
        roomId: (lockable.doorProperties || {}).roomId,
        connectedRoom: (lockable.doorProperties || {}).connectedRoom,
        direction: (lockable.doorProperties || {}).direction,
        lockType: lockRequirements.lockType
    } : null;
    let attemptEmitted = false;
    const emitAttempt = () => {
        if (attemptEmitted || !doorAttemptData) return;
        attemptEmitted = true;
        window.eventDispatcher.emit('door_unlock_attempt', doorAttemptData);
    };
    // A lock panel is about to start: refused in a fight (no event), otherwise the attempt is emitted
    const panelRefused = () => {
        if (refuseForFight(lockable, type)) return true;
        emitAttempt();
        return false;
    };
    // Refusals that come back immediately (no minigame): tell the NPC event system.
    const emitDoorUnlockFailed = (reason) => {
        emitAttempt();
        if (!doorAttemptData) return;
        const payload = { ...doorAttemptData, reason };
        window.eventDispatcher.emit('door_unlock_failed', payload);
        if (doorAttemptData.connectedRoom) {
            window.eventDispatcher.emit(`door_unlock_failed:${doorAttemptData.connectedRoom}`, payload);
        }
    };
    
    // The same for any other lockable (object_unlock_failed): wrong key, refused pick, wrong
    // PIN or password. Doors keep door_unlock_failed. The payload never carries a guess.
    const emitObjectFailed = (reason, method) => {
        if (type === 'door') return;
        emitObjectUnlockFailed(window.eventDispatcher, {
            // same fallback as password_failed (id, else objectId)
            objectId: lockable.scenarioData?.id || lockable.objectId,
            roomId: lockable.roomId || lockable.scenarioData?.roomId || window.currentPlayerRoom,
            lockType: lockRequirements.lockType,
            method,
            reason
        });
    };

    // A refusal that came from inside a lock's own overlay (fingerprint reader, RFID cloner):
    // report it, then show the door's lockedHint (if it has one) as the refusal toast.
    const refusedWithHint = (reason) => {
        emitDoorUnlockFailed(reason);
        showLockedHintToast(lockable);
    };

    switch(lockRequirements.lockType) {
        case 'key':
            // Note: requiredKey no longer available from server (security filtered)
            // Server will validate on unlock attempt
            const requiredKey = null;  // Will be validated server-side
            // A key the client itself finds wrong (the lock won't turn; no server call is made): one
            // event per attempt, from key-operations.js. A key the server refuses emits below.
            // Doors emit nothing here (a wrong key at a door stays silent, as a wrong PIN does).
            const onWrongKey = () => {
                emitObjectFailed('wrong_key', 'key');
            };
            console.log('KEY REQUIRED (server-side validation)');

            // Get all keys from player's inventory (including key ring)
            let playerKeys = [];
            
            // Check for individual keys
            const individualKeys = window.inventory.items.filter(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'key'
            );
            playerKeys = playerKeys.concat(individualKeys);
            
            // Check for key ring
            const keyRingItem = window.inventory.items.find(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'key_ring'
            );
            
            if (keyRingItem && keyRingItem.scenarioData.allKeys) {
                // Convert key ring keys to the format expected by the minigame
                const keyRingKeys = keyRingItem.scenarioData.allKeys.map(keyData => {
                    // Create a mock inventory item for each key in the ring
                    return {
                        scenarioData: keyData,
                        name: 'key',
                        objectId: `key_ring_${window.lockRef(keyData) || keyData.name}`
                    };
                });
                playerKeys = playerKeys.concat(keyRingKeys);
            }
            
            // Check for lockpick kit
            // E-NP: a warded lock (pickable: false) is never offered the pick
            const wardedLine = wardedLockMessage(lockable);
            const hasLockpick = !wardedLine && window.inventory.items.some(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'lockpick'
            );
            
            // Keys take priority, unless the player holds a lockpick and none of the
            // keys they hold can fit this lock: then open in lockpicking mode (the
            // pick UI still offers "Switch to Key Mode"). m01 Derek's door: the only
            // key that fits is inside a locked briefcase.
            const lockKeyPinsForFit = lockKeyPinsOf(lockable);
            const noHeldKeyFits = hasLockpick && playerKeys.length > 0 &&
                !anyKeyMightFitLock(playerKeys, lockKeyPinsForFit);

            if (playerKeys.length > 0 && !noHeldKeyFits) {
                // Keys take priority - go straight to key selection
                console.log('KEYS AVAILABLE - STARTING KEY SELECTION');
                if (panelRefused()) break;
                // Wrap unlockTarget to notify server first.
                // method is passed from the key selection minigame's onComplete:
                //   'key'      → player used a physical key from inventory
                //   'lockpick' → player switched to and completed pick mode
                const unlockWithServerNotification = async (lockable, type, layer, method = 'key') => {
                    const serverResponse = await notifyServerUnlock(lockable, type, method);
                    // The starter held its toast back (gated lock, or the server is asked): raise it on the final success
                    if (serverResponse?.success) {
                        window.expectContainerAfterUnlock?.(lockable, type);
                        window.gameAlert(method === 'lockpick' ? 'Successfully picked the lock!' : 'Successfully unlocked with the correct key!',
                            'success', 'Unlock Successful', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                    } else if (serverRefusedUnlock(serverResponse, method)) {
                        refusedAttemptAlert(serverResponse, method, lockable);
                        if (method === 'key' && serverResponse?.refused) emitDoorUnlockFailed('wrong_key');
                        if (isWrongGuessRefusal(serverResponse)) emitObjectFailed(method === 'key' ? 'wrong_key' : 'pick_refused', method);
                    }
                    unlockTarget(lockable, type, layer, serverResponse, { method });
                };
                startKeySelectionMinigame(lockable, type, playerKeys, requiredKey, unlockWithServerNotification, { wardedMessage: wardedSource(lockable)?.wardedMessage, noPick: !!wardedLine, onWrongKey });
            } else if (hasLockpick) {
                // Only lockpick available (or no held key fits) - launch lockpicking minigame directly
                console.log('LOCKPICK AVAILABLE - STARTING LOCKPICKING MINIGAME');
                // Before the watcher test, so a refused tap sets off no "caught picking" conversation
                if (panelRefused()) break;
                
                // CHECK: Should any NPC interrupt with person-chat instead?
                // (same gate as "Switch to Lockpicking" in the key minigame). With catchConfirm, "Try it" runs
                // tryPick again: the pick opens if nobody sees now, and only a watcher who still sees is charged.
                const startPick = () => {
                    let difficulty = lockable.doorProperties?.difficulty || lockable.scenarioData?.difficulty || lockable.properties?.difficulty || lockRequirements.difficulty || 'medium';
                    // Check for both keyPins (camelCase) and key_pins (snake_case)
                    let keyPins = lockable.doorProperties?.keyPins || lockable.doorProperties?.key_pins ||
                                  lockable.scenarioData?.keyPins || lockable.scenarioData?.key_pins ||
                                  lockable.properties?.keyPins || lockable.properties?.key_pins ||
                                  lockRequirements.keyPins || lockRequirements.key_pins;
                
                    console.log('🔓 Door/Item lock details:', {
                        hasDoorProperties: !!lockable.doorProperties,
                        doorKeyPins: lockable.doorProperties?.keyPins,
                        hasScenarioData: !!lockable.scenarioData,
                        scenarioKeyPins: lockable.scenarioData?.keyPins,
                        hasProperties: !!lockable.properties,
                        propertiesKeyPins: lockable.properties?.keyPins,
                        lockRequirementsKeyPins: lockRequirements.keyPins,
                        finalKeyPins: keyPins,
                        finalDifficulty: difficulty
                    });
                
                    startLockpickingMinigame(lockable, window.game, difficulty, async (success, outcome) => {
                        if (success) {
                            // Notify server of successful lockpick to update player_state and get room/container data
                            // 'key' when the player switched to key mode and a key opened it
                            const method = outcome?.method === 'key' ? 'key' : 'lockpick';
                            const serverResponse = await notifyServerUnlock(lockable, type, method);
                            // The starter held its toast back (gated lock, or the server is asked): raise it on the final success
                            if (serverResponse?.success) {
                                window.expectContainerAfterUnlock?.(lockable);
                                if (method === 'key') {
                                    window.gameAlert('Successfully unlocked with the correct key!', 'success', 'Unlock Successful', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                                } else {
                                    window.gameAlert('Successfully picked the lock!', 'success', 'Lockpicking', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
                                }
                            } else if (serverRefusedUnlock(serverResponse, method)) {
                                refusedAttemptAlert(serverResponse, method, lockable);
                                if (method === 'key' && serverResponse?.refused) emitDoorUnlockFailed('wrong_key');
                                if (isWrongGuessRefusal(serverResponse)) emitObjectFailed(method === 'key' ? 'wrong_key' : 'pick_refused', method);
                            }
                            setTimeout(() => {
                                // No toast here: minigame-starters.js already showed the pick or
                                // key success the moment the minigame completed (two toasts before)
                                unlockTarget(lockable, type, lockable.layer, serverResponse, { method });
                            }, 100);
                        } else {
                            console.log('LOCKPICK FAILED');
                            // Closing the minigame (outcome.cancelled) is not a failed attempt: no toast
                            if (!outcome?.cancelled && !window.minigameClosedByDamage?.()) {
                                window.gameAlert('Failed to pick the lock. Try again.', 'error', 'Pick Failed', 3000, refusalOptions(lockable));
                            }
                        }
                    }, keyPins, { onWrongKey, noKeyFits: noHeldKeyFits });  // Pass keyPins to minigame starter
                };
                const tryPick = () => {
                    if (catchLockpickInView(lockable, { retry: () => { if (!window.MinigameFramework?.currentMinigame) tryPick(); } })) return;
                    startPick();
                };
                tryPick();
            } else {
                console.log('NO KEYS OR LOCKPICK AVAILABLE');
                emitDoorUnlockFailed(wardedLine ? 'not_pickable' : 'no_key');
                // Opt-in hint: a scenario may author `lockedHint` on the door/room to tell the
                // player where the key comes from (SE lab F17). Doors without it keep the plain
                // "Requires key" line unchanged, so shipped missions behave exactly as before.
                if (wardedLine) {  // E-NP: say why no pick is offered, in place of 'Requires key'
                    window.gameAlert(appendLockedHint(wardedLine, lockable), 'error', 'Locked', lockedHintDuration(lockable, 4000, wardedLine), { whole: true, ...refusalOptions(lockable) });
                    break;
                }
                window.gameAlert(appendLockedHint('Requires key', lockable), 'error', 'Locked', lockedHintDuration(lockable, 4000, 'Requires key'), { whole: true, ...refusalOptions(lockable) });
            }
            break;

        case 'cryptex':
            console.log('CRYPTEX PASSWORD REQUESTED');
            if (panelRefused()) break;
            // Get cryptex config from lockable object
            const cryptexConfig = lockable.cryptexConfig || lockable.scenarioData?.cryptexConfig || lockable.doorProperties?.cryptexConfig || {};

            startCryptexMinigame(lockable, type, cryptexConfig, (success, result) => {
                if (success) {
                    unlockTarget(lockable, type, lockable.layer, result?.serverResponse);
                }
            });
            break;
        
        case 'combination':
            console.log('COMBINATION PADLOCK REQUESTED');
            if (panelRefused()) break;
            // The combination stays on the server (the lock's `requires`): the dials are
            // checked there, so nothing about the answer is passed to the minigame
            startCombinationMinigame(lockable, type, (success, result) => {
                if (success) {
                    unlockTarget(lockable, type, lockable.layer, result?.serverResponse);
                }
            });
            break;

        case 'pin':
            console.log('PIN CODE REQUESTED (server-side validation)');
            if (panelRefused()) break;
            // An authored lockedHint is shown inside the pad (startPinMinigame reads it from the
            // lockable); the pad's refusal toasts never repeat it.
            // Pass null for required code - will be validated server-side
            startPinMinigame(lockable, type, null, (success, result) => {
                if (success) {
                    unlockTarget(lockable, type, lockable.layer, result?.serverResponse);
                }
            }, { onRefused: (reason) => emitObjectFailed(reason, 'pin') });
            break;

        case 'password':
            console.log('PASSWORD REQUESTED (server-side validation)');
            if (panelRefused()) break;

            // Get password options from the lockable object
            // Doors keep their options on doorProperties; containers use scenarioData.
            const pwDoor = lockable.doorProperties || {};
            const passwordOptions = {
                passwordHint: lockable.passwordHint || lockable.scenarioData?.passwordHint || pwDoor.passwordHint || '',
                showHint: lockable.showHint || lockable.scenarioData?.showHint || pwDoor.showHint || false,
                showKeyboard: lockable.showKeyboard || lockable.scenarioData?.showKeyboard || pwDoor.showKeyboard || false,
                maxAttempts: lockable.maxAttempts ?? lockable.scenarioData?.maxAttempts ?? pwDoor.maxAttempts,
                lockoutSeconds: lockable.lockoutSeconds || lockable.scenarioData?.lockoutSeconds || pwDoor.lockoutSeconds || 0,
                postitNote: lockable.postitNote || lockable.scenarioData?.postitNote || pwDoor.postitNote || '',
                showPostit: lockable.showPostit || lockable.scenarioData?.showPostit || pwDoor.showPostit || false,
                // A wrong password at a door: door_unlock_failed (reason wrong_password,
                // or wrong_password_case when only the letter case was wrong)
                onRefused: (reason, info) => { emitDoorUnlockFailed(reason); if (info?.serverAnswered) emitObjectFailed(reason, 'password'); }
            };

            // An authored lockedHint is shown inside the pad (startPasswordMinigame reads it from
            // the lockable); the pad's refusal toasts never repeat it.
            // Pass null for required password - will be validated server-side
            startPasswordMinigame(lockable, type, null, (success, result) => {
                if (success) {
                    unlockTarget(lockable, type, lockable.layer, result?.serverResponse);
                }
            }, passwordOptions);
            break;

        case 'ransomware_display':
            console.log('RANSOMWARE DISPLAY LOCK TYPE TRIGGERED');
            // Ahead of onRead.setVariable and completesTaskOnOpen: a refused screen sets and completes nothing
            if (panelRefused()) break;
            // Process onRead.setVariable (same helper as interactions.js readable items)
            // This emits global_variable_changed:varName so NPC eventMappings can react.
            // A room sprite carries onRead itself; a display handed over from a container waited
            // for this open (utils/read-action.js) and carries its read as _pendingRead.
            {
                if (!firePendingRead(lockable)) {
                    applySetVariables(readSetVariables(lockable, { pickupFallback: false }),
                        { log: '📖 ransomware_display onRead.setVariable' });
                }

                // Also complete any tasks directly listed in completesTaskOnOpen.
                // Provides a reliable fallback for manual tasks where the NPC eventMapping
                // chain may not be available (e.g., scenario has no reacting NPC).
                const completesTask = lockable.completesTaskOnOpen;
                if (completesTask && window.objectivesManager) {
                    const tasks = Array.isArray(completesTask) ? completesTask : [completesTask];
                    tasks.forEach(taskId => {
                        console.log(`📖 ransomware_display completesTaskOnOpen: ${taskId}`);
                        window.objectivesManager.completeTask(taskId);
                    });
                }
            }
            startRansomwareDisplayMinigame(lockable, type);
            break;

        case 'infusion_pump':
            if (panelRefused()) break;
            startInfusionPumpMinigame(lockable, type, async (success) => {
                if (success) {
                    const serverResponse = await notifyServerUnlock(lockable, type, 'infusion_pump');
                    if (serverResponse?.networkError) noAnswerAlert();
                    unlockTarget(lockable, type, lockable.layer, serverResponse);
                }
            });
            break;

        case 'backup_recovery':
            console.log('BACKUP RECOVERY LOCK TYPE TRIGGERED');
            if (panelRefused()) break;
            startBackupRecoveryMinigame(lockable, type, async (success) => {
                if (success) {
                    const serverResponse = await notifyServerUnlock(lockable, type, 'backup_recovery');
                    if (serverResponse?.networkError) noAnswerAlert();
                    unlockTarget(lockable, type, lockable.layer, serverResponse);
                }
            });
            break;
            
        case 'biometric':
            // The reader overlay owns the whole check: pick a lift, then accepted / partial read /
            // no match / no prints (systems/biometric-lock.js, minigames/biometrics/).
            // Never refused for a fight: it already stays open under hits (player-damage-interrupt.js).
            emitAttempt();
            startFingerprintReader(lockable, type, lockRequirements, (sample) => {
                notifyServerUnlock(lockable, type, 'biometric', sample).then(serverResponse => {
                    if (serverResponse?.secondStepCancelled) return;
                    // The server was asked and did not say yes (S10: no reached, matching print; or a
                    // refusal of its own, a switched-off lock). Nothing opens; the player can dust the
                    // print again and retry (an honest lift always passes).
                    if (serverRefusedUnlock(serverResponse, 'biometric') || (!serverResponse?.success && lockRequiresSample(lockable))) {
                        readerRefusalAlert(serverResponse, lockable, {
                            line: 'The reader rejected the print. Try again.', title: 'Fingerprint Reader',
                            networkLine: "Couldn't reach the reader. Try again."
                        });
                        // the line above already carries the hint; a dropped request or a scope refusal is not the player's mistake
                        if (isCardOrDeviceRefusal(serverResponse)) emitDoorUnlockFailed('biometric_missing');
                        return;
                    }
                    // The reader holds its unlock toast while the server is asked (on a gated or
                    // requiresSample lock too): it comes now, on the yes.
                    if (serverResponse?.success) {
                        window.gameAlert(`You unlocked the ${type}.`, 'success', 'Biometric Unlock Successful', 5000, { kind: 'feedback', itemId: lockItemId(lockable) });
                    }
                    unlockTarget(lockable, type, lockable.layer, serverResponse);
                });
            }, refusedWithHint);
            break;
            
        case 'bluetooth':
            console.log('BLUETOOTH UNLOCK ATTEMPT');
            emitAttempt(); // no panel: never refused for a fight
            const requiredDevice = lockRequirements.requires; // MAC address or device name
            console.log('BLUETOOTH DEVICE REQUIRED', requiredDevice);
            
            // Check if we have a bluetooth scanner in inventory
            const hasScanner = window.inventory.items.some(item => 
                item && item.scenarioData && 
                item.scenarioData.type === 'bluetooth_scanner'
            );
            
            if (!hasScanner) {
                console.log('NO BLUETOOTH SCANNER');
                emitDoorUnlockFailed('no_scanner');
                const noScannerLine = `You need a Bluetooth scanner to access this ${type}.`;
                window.gameAlert(appendLockedHint(noScannerLine, lockable), 'error', 'Scanner Required', lockedHintDuration(lockable, 4000, noScannerLine), { whole: true, ...refusalOptions(lockable) });
                break;
            }
            
            // Check if we have the required device in our bluetooth scan results
            const bluetoothData = window.gameState?.bluetoothDevices || [];
            const requiredDeviceData = bluetoothData.find(device => 
                device.mac === requiredDevice || device.name === requiredDevice
            );
            
            console.log('BLUETOOTH SCAN DATA', JSON.stringify(bluetoothData));
            console.log('REQUIRED DEVICE CHECK', { required: requiredDevice, found: !!requiredDeviceData });
            
            if (requiredDeviceData) {
                // Check signal strength - need to be close enough
                const minSignalStrength = lockable.minSignalStrength || -70; // dBm
                
                if (requiredDeviceData.signalStrength >= minSignalStrength) {
                    console.log('BLUETOOTH UNLOCK SUCCESS');
                    // Notify server and get room/container data
                    const bluetoothAlert = () => window.gameAlert(`Successfully connected to ${requiredDeviceData.name} and unlocked the ${type}.`,
                        'success', 'Bluetooth Unlock Successful', 5000);
                    // The alert waits for the server's yes (a cancelled step or a refusal shows none of it)
                    notifyServerUnlock(lockable, type, 'bluetooth').then(serverResponse => {
                        if (serverResponse?.secondStepCancelled) return;
                        if (serverRefusedUnlock(serverResponse, 'bluetooth')) {
                            readerRefusalAlert(serverResponse, lockable, { line: 'The connection was refused.', title: 'Bluetooth' });
                            if (isCardOrDeviceRefusal(serverResponse)) emitDoorUnlockFailed('bluetooth_refused');
                            return;
                        }
                        // Answered yes, or no server to ask (offline): say it, then open
                        bluetoothAlert();
                        unlockTarget(lockable, type, lockable.layer, serverResponse);
                    });
                } else {
                    console.log('BLUETOOTH SIGNAL TOO WEAK', 
                        `Signal: ${requiredDeviceData.signalStrength}dBm < Required: ${minSignalStrength}dBm`);
                    const weakLine = `Bluetooth device detected but signal too weak (${requiredDeviceData.signalStrength}dBm). Move closer.`;
                    window.gameAlert(appendLockedHint(weakLine, lockable), 'error', 'Weak Signal', lockedHintDuration(lockable, 4000, weakLine), { whole: true });
                }
            } else {
                console.log('BLUETOOTH DEVICE NOT FOUND', 
                    `Required: '${requiredDevice}', Available: ${bluetoothData.map(d => d.name || d.mac).join(", ") || "none"}`);
                const notFoundLine = `This ${type} requires connection to '${requiredDevice}', which hasn't been detected yet.`;
                window.gameAlert(appendLockedHint(notFoundLine, lockable), 'error', 'Device Not Found', lockedHintDuration(lockable, 5000, notFoundLine), { whole: true });
            }
            break;

        case 'ble': {
            console.log('BLE LOCK INTERACTION');
            const hasBleScannerTool = window.inventory?.items?.some(
                item => item?.scenarioData?.type === 'ble_scanner' || item?.type === 'ble_scanner'
            );
            if (!hasBleScannerTool) {
                emitAttempt();
                window.gameAlert(
                    `You need a BLE scanner to interact with this ${type}.`,
                    'error', 'Scanner Required', 4000, refusalOptions(lockable)
                );
                break;
            }
            const askServer = () => {
                // One request at a time (a second tap on a slow connection), for as long as a tap may wait
                if (Date.now() - (bleAskedAt.get(lockable) ?? -Infinity) < OPEN_PENDING_LIMIT_MS) return;
                bleAskedAt.set(lockable, Date.now());
                const bleGated = lockHasSecondStep(lockable);
                notifyServerUnlock(lockable, type, 'ble').then(serverResponse => {
                    bleAskedAt.delete(lockable);
                    // S8c: pairing on a gated BLE object ran neither its task nor its globals:
                    // they follow the final answer (an ungated one ran them when it paired)
                    if (bleGated && serverResponse?.success) applyBlePairEffects(lockable.scenarioData);
                    if (serverRefusedUnlock(serverResponse)) refusedAttemptAlert(serverResponse, 'ble', lockable);
                    unlockTarget(lockable, type, lockable.layer, serverResponse);
                });
            };
            // Paired already but still locked (the request was dropped, or its second step cancelled):
            // the scanner has nothing left to do for a paired device, so ask the server again
            const mac = lockable.scenarioData?.mac;
            if (mac && window.gameState?.bleDevices?.some(d => d.mac === mac && d.paired === true)) {
                if (!panelRefused()) askServer();
                break;
            }
            if (window.startBleScannerMinigame) {
                if (panelRefused()) break;
                window.startBleScannerMinigame(lockable, {
                    preselectTarget: lockable,
                    type,
                    onComplete: (success) => { if (success) askServer(); }
                });
            } else {
                emitAttempt();
                console.error('startBleScannerMinigame not available');
            }
            break;
        }

        case 'rfid':
            console.log('RFID LOCK UNLOCK ATTEMPT');

            // Support both single card ID (legacy) and array of card IDs, and find any
            // matching physical keycard or saved clone — shared with the gate
            // clone-as-entry path (evaluateRfidCredential). A lock with an access list
            // and no `requires` has no specific card, so nothing can match step 1.
            const rfidHasRequires = lockRequirements.requires != null && lockRequirements.requires !== '' &&
                !(Array.isArray(lockRequirements.requires) && lockRequirements.requires.length === 0);
            const {
                requiredCardIds, keycards, matchingKeycard, hasValidCard,
                cloner, hasCloner, savedCards, hasValidClone
            } = evaluateRfidCredential(hasRfidAccessList(lockRequirements) && !rfidHasRequires
                ? [] : lockRequirements.requires);

            // Check if door accepts UID-only emulation (for DESFire cards)
            const acceptsUIDOnly = lockRequirements.acceptsUIDOnly || false;

            console.log('RFID CARD REQUIRED', requiredCardIds, 'acceptsUIDOnly:', acceptsUIDOnly);

            console.log('RFID CHECK', {
                requiredCardIds,
                acceptsUIDOnly,
                hasCloner,
                keycardsCount: keycards.length,
                savedCardsCount: savedCards.length,
                hasValidCard,
                hasValidClone,
                matchingKeycard: matchingKeycard?.scenarioData?.name
            });

            // The electric strike alongside the door opening: the shared door sound
            // (ui-sounds.js), the same one a gate door with an RFID lock plays
            const playRfidUnlockSound = () => {
                try { playUISound('door_release'); } catch (e) {}
            };

            // An access-list unlock the server allowed: take the contents it sent back for
            // an object, then open the target with that answer (no second unlock request). For
            // an object with contents, the container opens only when the player was there to
            // see it: a late yes (late: true) leaves it for the player to open (review R1 M1).
            // A yes for a target the client has already opened is dropped, so two copiers
            // answered yes on one door open it once (R1 m6).
            const rfidTargetOpen = () => type === 'door'
                ? lockable.doorProperties?.locked === false
                : (lockable.scenarioData ? lockable.scenarioData.locked === false : lockable.locked === false);
            const applyRfidAccessUnlock = (response, line, { late = false } = {}) => {
                if (rfidTargetOpen()) return;
                if (response && response.hasContents && response.contents && lockable.scenarioData) {
                    lockable.scenarioData.contents = response.contents;
                }
                if (late) {
                    // Another copier still up on this lock has nothing left to do
                    const open = window.MinigameFramework?.currentMinigame;
                    if (open && open.params && open.params.rfidLockTarget === lockable && typeof open.complete === 'function') {
                        try { open.complete(false); } catch (e) { console.warn('closing the copier failed:', e); }
                    }
                }
                playRfidUnlockSound();
                unlockTarget(lockable, type, lockable.layer, response, { autoOpen: !late });
                window.gameAlert(line, 'success', 'Access Granted', 3000, late ? {} : { kind: 'feedback', immediate: true, itemId: lockItemId(lockable) });
            };

            // A card or copy the server refused at this reader (a 4xx, a network error, no answer): the
            // reader buzzes, one plain line, door_unlock_failed. No release sound, no "Access Granted".
            const rfidRefused = (serverResponse) => {
                const realRefusal = isCardOrDeviceRefusal(serverResponse);
                if (realRefusal) playUISound('reject'); // a "no" cue; a scope refusal or a route not reached yet is not one
                readerRefusalAlert(serverResponse, lockable, {
                    line: serverResponse?.reason === 'uid_only' ? 'Reader requires full authentication' : 'Access denied',
                    title: doorRefusalTitle(lockable, 'Access Denied')
                });
                if (realRefusal) emitDoorUnlockFailed(serverResponse?.reason === 'uid_only' ? 'uid_only' : 'wrong_card');
            };

            // The card copier's reader screen: tap a held card or emulate a saved one.
            // accessList: the lock is decided by the server from its access list (UX slice
            // 3b): each Emulate (or tap) sends that one card's id and waits for the answer.
            // refusedKeycards: the held keycards the server has just refused at this reader,
            // which the copier names as refused rather than offering them again (R1 m3).
            const startRfidReader = ({ accessList = false, refusedKeycards = [] } = {}) => {
                // Every caller of the reader screen: refused in a fight (the held-card and access-list
                // requests before it are not panels, so they are never refused)
                if (panelRefused()) return;
                const params = {
                    // The lock this copier is held to, so a late yes can close it (R1 m6)
                    rfidLockTarget: lockable,
                    mode: 'unlock',
                    requiredCardIds: requiredCardIds,
                    acceptsUIDOnly: acceptsUIDOnly,
                    availableCards: keycards,  // Cards they can read in the minigame
                    hasCloner: hasCloner,
                    // The copier opens on this reader, named by the door's sign or the object
                    readerName: rfidReaderName(lockable),
                    // A refused card or clone at the reader: door_unlock_failed (reason
                    // wrong_card or uid_only), same as a refused key or fingerprint
                    onRefused: refusedWithHint,
                    onComplete: async (success, result) => {
                        if (!success) return;
                        // At an access list the copier already has the server's yes
                        if (result && result.serverResponse) {
                            setTimeout(() => applyRfidAccessUnlock(result.serverResponse, rfidOpenedLine(result, type)), 100);
                            return;
                        }
                        // Notify server and get room/container data
                        const serverResponse = await notifyServerUnlock(lockable, type, 'rfid');
                        // S8c: no sound and no "Access Granted" for a step that was not passed
                        if (serverResponse?.secondStepCancelled) return;
                        if (serverRefusedUnlock(serverResponse, 'rfid')) { rfidRefused(serverResponse); return; }
                        if (lockHasSecondStep(lockable) && !serverResponse?.success) return;
                        setTimeout(() => {
                            playRfidUnlockSound();
                            unlockTarget(lockable, type, lockable.layer, serverResponse);
                            window.gameAlert(rfidOpenedLine(result, type), 'success', 'Access Granted', 3000, { kind: 'feedback', itemId: lockItemId(lockable) });
                        }, 100);
                    }
                };
                if (accessList) {
                    params.accessList = true;
                    // The object's own refusal line, for refusals the server decides at the access
                    // list. Not on STEP 1b (a `requires` refusal is decided locally, and the line
                    // is written about the list).
                    const deniedLine = rfidCustomDeniedLine(lockable);
                    if (deniedLine) params.accessDeniedLine = deniedLine;
                    params.refusedKeycards = refusedKeycards;
                    params.requestAccess = (cardIds) => requestRfidAccessUnlock(lockable, type, cardIds);
                    // The copier was closed while the server was still answering, and the answer
                    // was yes: the server has unlocked it, so the world follows
                    params.onLateAccessUnlock = (result) => applyRfidAccessUnlock(result.serverResponse, rfidOpenedLine(result, type), { late: true });
                }
                window.startRFIDMinigame(lockable, type, params);
            };

            // Access model 4.1: a lock with an access list (roles or people) is decided by
            // the server. The first request carries the physical keycards only; a copy opens
            // the door only through the copier, one copy per Emulate (UX slice 3b, q97).
            const rfidAccessList = hasRfidAccessList(lockRequirements);
            const accessKeycardIds = rfidAccessList ? heldRfidCardIds({ copies: false }) : [];
            // Saved copies to offer at the reader. A cancelled one is still listed, so the
            // copier shows it refused ("Card cancelled") rather than hiding it.
            const copierHasCopies = hasCloner && savedCards.length > 0;
            const showAccessRefusal = (answer) => {
                const outcome = answer.outcome;
                if (outcome === 'scope' || outcome === 'not_reachable') {
                    accessNotCardAlert(answer, lockable);
                } else if (outcome === 'uid_only') {
                    playUISound('reject');
                    window.gameAlert(appendLockedHint('Reader requires full authentication', lockable), 'error', doorRefusalTitle(lockable, 'Access Denied'), lockedHintDuration(lockable, 4000, 'Reader requires full authentication'), { whole: true, ...refusalOptions(lockable) });
                    emitDoorUnlockFailed('uid_only');
                } else if (outcome === 'denied') {
                    playUISound('reject');
                    const deniedLine = rfidAccessDeniedLine(lockRequirements.access, type, lockable?.scenarioData?.accessDeniedLine);
                    window.gameAlert(appendLockedHint(deniedLine, lockable), 'error', doorRefusalTitle(lockable, 'Access Denied'), lockedHintDuration(lockable, 4000, deniedLine), { whole: true, ...refusalOptions(lockable) });
                    emitDoorUnlockFailed('wrong_card');
                } else {
                    noAnswerAlert();
                }
            };

            // STEP 1a: a held keycard matches `requires` - open directly (today's rule). The swipe
            // toast is immediate: it answers the player's tap, so it must not queue behind the
            // pick-up and objective toasts that fill the stack just after Kevin hands the card over.
            if (hasValidCard) {
                const cardName = matchingKeycard.scenarioData.name || 'Keycard';
                console.log(`RFID DIRECT UNLOCK with physical keycard: ${cardName}`);
                emitAttempt(); // no panel: never refused for a fight
                
                // Notify server and unlock
                notifyServerUnlock(lockable, type, 'rfid').then(serverResponse => {
                    // S8c: no sound and no "Access Granted" for a step that was not passed
                    if (serverResponse?.secondStepCancelled) return;
                    if (serverRefusedUnlock(serverResponse, 'rfid')) { rfidRefused(serverResponse); return; }
                    if (lockHasSecondStep(lockable) && !serverResponse?.success) return;
                    playRfidUnlockSound();
                    unlockTarget(lockable, type, lockable.layer, serverResponse);
                    const sayOpened = () => window.gameAlert(`${lockable.scenarioData?.type === 'ops_log_terminal' ? 'Terminal' : 'Door'} opened with ${cardName}`, 'success', 'Access Granted', 3000, { kind: 'feedback', immediate: true, itemId: lockItemId(lockable) });
                    // A door says so only once the room behind it has loaded
                    if (type === 'door' && window.whenDoorRoomShown) window.whenDoorRoomShown(lockable, sayOpened);
                    else sayOpened();
                }).catch(error => {
                    console.error('RFID unlock failed:', error);
                    window.gameAlert('Access denied', 'error', doorRefusalTitle(lockable, 'Error'), lockedHintDuration(lockable, 3000, 'Access denied'), refusalOptions(lockable));
                });
            }
            // STEP 1b: a saved copy matches `requires` - the reader, where the minigame
            // applies the lock's acceptsUIDOnly itself (today's rule)
            else if (hasValidClone) {
                startRfidReader();
            }
            // STEP 2: the lock has an access list. The held keycards go in one request; if
            // the server refuses them (or none is held) and the copier holds saved cards, the
            // copier opens on the reader, where each Emulate asks the server about one copy.
            else if (rfidAccessList && (accessKeycardIds.length > 0 || copierHasCopies)) {
                if (accessKeycardIds.length === 0) {
                    console.log('RFID ACCESS LIST: no keycard held, the copier opens at the reader');
                    startRfidReader({ accessList: true });
                } else {
                    console.log('RFID ACCESS LIST: asking the server', { cards: accessKeycardIds.length });
                    emitAttempt(); // the held cards go to the server with no panel: never refused
                    requestRfidAccessUnlock(lockable, type, accessKeycardIds).then((answer) => {
                        const { outcome, response } = answer;
                        if (outcome === 'unlocked') {
                            // The server names the player's own card that passed
                            applyRfidAccessUnlock(response, rfidOpenedLine(rfidAccessUnlockResult(response), type));
                        } else if (outcome === 'second_step_cancelled') {
                            // S8c: the step was not passed. No reject sound, no refusal event, no
                            // refusedKeycards (nothing was refused); lockStep gave its own feedback.
                            if (copierHasCopies) startRfidReader({ accessList: true });
                        } else if (outcome === 'scope' || outcome === 'not_reachable') {
                            // Not the card: the copies would be refused for the same reason, so the
                            // copier stays shut and nothing is buzzed or reported
                            showAccessRefusal(answer);
                        } else if (outcome !== 'error' && copierHasCopies && refuseForFight(lockable, type)) {
                            // The copier stays shut in a fight, so the refused badges are named here
                            showAccessRefusal(answer);
                        } else if (outcome !== 'error' && copierHasCopies) {
                            // The badges did not open it: the reader buzzes, the refusal is
                            // reported as at any refused door (no toast, the copier says it),
                            // and the copier comes up on the reader with the saved copies to try
                            playUISound('reject');
                            emitDoorUnlockFailed(outcome === 'uid_only' ? 'uid_only' : 'wrong_card');
                            startRfidReader({ accessList: true, refusedKeycards: accessKeycardIds });
                        } else {
                            showAccessRefusal(answer);
                        }
                    });
                }
            }
            // STEP 3: today's flow. A cloner with nothing to offer (no keycards to tap, no
            // saved clones): the reader just refuses, rather than opening an empty cloner
            // screen (m07 U9)
            else if (hasCloner && keycards.length === 0 && savedCards.length === 0) {
                console.log('RFID CLONER EMPTY: no keycards, no saved cards');
                window.gameAlert(appendRfidReaderCue('Access denied. No keycard, and nothing saved on the cloner.', lockable), 'error', doorRefusalTitle(lockable, 'Access Denied'), rfidReaderCueDuration(lockable, 4000, 'Access denied. No keycard, and nothing saved on the cloner.'), { whole: true, ...refusalOptions(lockable) });
                emitDoorUnlockFailed('no_card');
            }
            // If player has RFID cloner, open minigame to emulate or read cards. At an access
            // list (only cancelled or id-less keycards held, nothing saved) it opens on the
            // reader, where a cancelled card is refused, not on the menu that would read it (R1 m5)
            else if (hasCloner) {
                startRfidReader({ accessList: rfidAccessList });
            }
            // No valid keycard and no cloner
            else {
                console.log('NO RFID CARDS OR CLONER AVAILABLE');
                window.gameAlert(appendRfidReaderCue('Requires RFID keycard', lockable), 'error', doorRefusalTitle(lockable, 'Access Denied'), rfidReaderCueDuration(lockable, 4000, 'Requires RFID keycard'), { whole: true, ...refusalOptions(lockable) });
                emitDoorUnlockFailed('no_card');
            }
            break;

        case 'story': {
            // A door the story keeps shut (SK1). No key, code or tool opens it, so no minigame
            // starts, nothing held is tried or used, and no unlock is sent: the server refuses
            // every method here. The story opens it (an NPC's unlock_door tag or unlockDoor
            // mapping, a flag reward, a deduction effect), and a reload then sees it unlocked.
            // The door's lockedHint is the whole message; the validator requires one.
            emitDoorUnlockFailed('story_locked');
            // The hint alone (showLockedHintToast); the plain line only when none was authored.
            // Read as getLockedHint reads it, which node test harnesses do not all export.
            const storyHint = [lockable?.lockedHint, lockable?.doorProperties?.lockedHint, lockable?.scenarioData?.lockedHint]
                .find((h) => typeof h === 'string' && h);
            if (storyHint) showLockedHintToast(lockable);
            else window.gameAlert(STORY_LOCK_DEFAULT_LINE, 'error', 'Locked', 5000 /* no hint here: the plain refusal floor */, { whole: true, ...refusalOptions(lockable) });
            break;
        }

        default:
            emitAttempt();
            window.gameAlert(appendLockedHint(`This ${type} requires ${lockRequirements.lockType} to unlock.`, lockable), 'info', 'Locked', lockedHintDuration(lockable, 4000, `This ${type} requires ${lockRequirements.lockType} to unlock.`), { whole: true });
            break;
    }
}

// SK1: the line a story door (lockType "story") shows when it has no lockedHint. The validator
// makes lockedHint an error to leave out, so this is a fallback only. It names no tool or code.
export const STORY_LOCK_DEFAULT_LINE = "This door won't open.";

// E-NP: a key lock authored `pickable: false` (warded) takes only its key. The server refuses the
// pick (reason not_pickable); the client offers none and shows this line instead. Other lock types
// and unlocked locks ignore the flag. Not the needs layer's runtime `pickable` (npc-needs.js).
export const WARDED_DEFAULT_MESSAGE = 'This lock is too fine to pick.';
function wardedSource(lockable) {
    if (!lockable || typeof lockable !== 'object') return null;
    for (const src of [lockable.doorProperties, lockable.scenarioData, lockable.properties]) {
        if (!src || src.pickable !== false || src.locked === false) continue;
        if (src.lockType && src.lockType !== 'key') continue;
        return src;
    }
    return null;
}
export function wardedLockMessage(lockable) {
    const src = wardedSource(lockable);
    if (!src) return null;
    return (typeof src.wardedMessage === 'string' && src.wardedMessage.trim()) ? src.wardedMessage : WARDED_DEFAULT_MESSAGE;
}

export function getLockRequirementsForDoor(doorSprite) {
    // First, check if the door sprite has lock properties directly
    if (doorSprite.doorProperties) {
        const props = doorSprite.doorProperties;
        // Return lock requirements if door has any lock data (locked or not)
        if (props.locked !== undefined) {
            return {
                locked: props.locked,
                lockType: props.lockType,
                requires: props.requires,
                keyPins: props.keyPins,  // Include keyPins for scenario-based locks
                difficulty: props.difficulty,
                access: props.access ?? null,  // rfid access list (access model 4.1)
                acceptsUIDOnly: props.acceptsUIDOnly ?? null,
                secondStep: props.secondStep ?? null,  // S8c
                npcStepOpener: props.npcStepOpener ?? null
            };
        }
    }
    
    // Fallback: Try to find lock requirements from scenario data
    const doorWorldX = doorSprite.x;
    const doorWorldY = doorSprite.y;
    
    const overlappingRooms = [];
    Object.entries(rooms).forEach(([roomId, otherRoom]) => {
        const doorCheckArea = {
            x: doorWorldX - DOOR_ALIGN_OVERLAP,
            y: doorWorldY - DOOR_ALIGN_OVERLAP,
            width: DOOR_ALIGN_OVERLAP * 2,
            height: DOOR_ALIGN_OVERLAP * 2
        };
        
        const roomBounds = {
            x: otherRoom.position.x,
            y: otherRoom.position.y,
            width: otherRoom.map.widthInPixels,
            height: otherRoom.map.heightInPixels
        };
        
        if (boundsOverlap(doorCheckArea, roomBounds)) {
            const roomCenterX = roomBounds.x + (roomBounds.width / 2);
            const roomCenterY = roomBounds.y + (roomBounds.height / 2);
            const player = window.player;
            const distanceToPlayer = player ? Phaser.Math.Distance.Between(
                player.x, player.y,
                roomCenterX, roomCenterY
            ) : 0;
            
            const gameScenario = window.gameScenario;
            const roomData = gameScenario?.rooms?.[roomId];
            
            overlappingRooms.push({
                id: roomId,
                room: otherRoom,
                distance: distanceToPlayer,
                lockType: roomData?.lockType,
                requires: roomData?.requires,
                keyPins: roomData?.keyPins || roomData?.key_pins,  // Include keyPins from scenario (supports both cases)
                difficulty: roomData?.difficulty,
                locked: roomData?.locked,
                access: roomData?.access ?? null,
                acceptsUIDOnly: roomData?.acceptsUIDOnly ?? null,
                secondStep: roomData?.secondStep ?? null,  // S8c
                npcStepOpener: roomData?.npcStepOpener ?? null
            });
        }
    });
    
    const lockedRooms = overlappingRooms
        .filter(r => r.locked)
        .sort((a, b) => b.distance - a.distance);

    if (lockedRooms.length > 0) {
        const targetRoom = lockedRooms[0];
        return {
            locked: targetRoom.locked,
            lockType: targetRoom.lockType,
            requires: targetRoom.requires,
            keyPins: targetRoom.keyPins,  // Include keyPins from scenario
            difficulty: targetRoom.difficulty,
            access: targetRoom.access,
            acceptsUIDOnly: targetRoom.acceptsUIDOnly,
            secondStep: targetRoom.secondStep,  // S8c
            npcStepOpener: targetRoom.npcStepOpener
        };
    }
    
    return null;
}

export function getLockRequirementsForItem(item) {
    if (!item.scenarioData) return null;

    return {
        locked: item.scenarioData.locked,
        lockType: item.scenarioData.lockType || 'key',
        requires: item.scenarioData.requires || '',
        keyPins: item.scenarioData.keyPins,  // Include keyPins for scenario-based locks
        difficulty: item.scenarioData.difficulty,
        access: item.scenarioData.access ?? null,  // rfid access list (access model 4.1)
        acceptsUIDOnly: item.scenarioData.acceptsUIDOnly ?? null,
        secondStep: item.scenarioData.secondStep ?? null  // S8c
    };
}

// Whether unlocking this container will open its panel 500 ms later, so a held unlock toast has
// something to wait for. False for a dispensing container (hands its contents over), an empty
// contents array (handleContainerInteraction only says "is empty"), a knocked-out player
// (startMinigame refuses), and a page without the container screen. A knockout that lands inside
// the 500 ms cannot be seen from here; the toast then waits out the 4 s hold.
function containerPanelWillOpen(data) {
    if (data.dispenses === true) return false;
    if (Array.isArray(data.contents) && data.contents.length === 0 && breakInStateOf(data.id) !== 'unspent') return false;
    if (!window.handleContainerInteraction || !window.startContainerMinigame) return false;
    if (window.playerIsKnockedOut?.()) return false;
    return true;
}

/**
 * Topic clues (live play 3, A): whether this object is a suspect's break-in, and spent or not.
 * 'unspent', 'spent' or null (not a break-in, or a case with no topicClues). Read from the live
 * view the deduction runtime keeps (its breakIns[s].used is set on a find, and comes back on a
 * reload), else the scenario's own topicClues.
 */
export function breakInStateOf(objectId) {
    if (!objectId) return null;
    let view = null;
    try { view = typeof window.deductionRuntime?.topicClues === 'function' ? window.deductionRuntime.topicClues() : null; } catch (e) { view = null; }
    view = view || window.gameScenario?.social?.deduction?.topicClues;
    const breakIns = view?.breakIns;
    if (!breakIns || typeof breakIns !== 'object') return null;
    let state = null;
    for (const b of Object.values(breakIns)) {
        if (!b || b.object !== objectId) continue;
        if (b.used !== true) return 'unspent';
        state = 'spent';
    }
    return state;
}

// How long after a successful unlock the container opens. 500 ms lets the unlock message show
// (aa53ce53ea); it is not needed to close the pad, whose onComplete runs after its cleanup. A
// lock opened from a PC desktop (the sprite carries pcScreen) has nothing to wait for: the PC
// closed to make room for the pad, so the 500 ms showed the bare room between pad and folder
// (pc-return D1). The held unlock toast (expectPanelWithin) does not depend on this delay.
export function containerOpenDelayMs(lockable) {
    return lockable && lockable.pcScreen ? 0 : 500;
}

// opts.autoOpen false: an object with contents is unlocked and its contents kept, but the
// container minigame is not launched (a late access-list yes, when the player may be
// elsewhere or in another minigame: UX slice 3b R1 M1).
// opts.method: how it opened ('key', 'lockpick', 'npc', 'rfid', ...); it rides on the unlock events,
// and falls back to the lock's own type when the caller does not say.
// Returns true when something is still to open; opts.onOpenDone is then called once it has
// (or could not). Otherwise returns nothing and never calls it.
/**
 * A keypad's yes that lands after the pad was closed: the server has unlocked it, so the world
 * follows and the player is told. Nothing pops open: they have left the pad. A refusal says nothing.
 * With a new pad already open on the same lock, that pad succeeds as it normally would instead.
 */
export function applyLatePadUnlock(lockable, type, response, label) {
    if (!response?.success) return;
    // Already open (a second pad got there first): no second unlock
    const state = type === 'door' ? lockable.doorProperties : (lockable.scenarioData || lockable);
    if (state?.locked === false) return;
    // Locked containers arrive with their contents stripped: set them first, so unlockTarget
    // sees a container and emits item_unlocked
    if (response.hasContents && response.contents && lockable.scenarioData) {
        lockable.scenarioData.contents = response.contents;
    }
    const open = window.MinigameFramework?.currentMinigame;
    if (open?.acceptLateYes && (open.params?.lockable || open.params?.sprite) === lockable) {
        open.acceptLateYes(response);
        return;
    }
    unlockTarget(lockable, type, lockable.layer, response, { autoOpen: false });
    // A cryptex's own success line says no "Correct ...!"
    const said = label === 'cryptex' ? 'Cryptex Unlocked! The end cap slides free.' : `Correct ${label}! The ${type} is now unlocked.`;
    window.gameAlert?.(said, 'success', 'Access Granted', 4000, { kind: 'feedback', itemId: lockItemId(lockable) });
}
if (typeof window !== 'undefined') window.applyLatePadUnlock = applyLatePadUnlock;

export function unlockTarget(lockable, type, layer, serverResponse, { autoOpen = true, method, onOpenDone } = {}) {
    let opening = false;
    // S8c: a cancelled second step opens nothing and says nothing (no item_unlocked, no door_unlocked)
    // Nothing will open on any of these three: a hand-over from a container is told, so it comes back at once
    if (serverResponse && serverResponse.secondStepCancelled) { lockable?.onOpenSettled?.(); return; }
    if (serverResponse && serverResponse.notPickable) { lockable?.onOpenSettled?.(); return; }  // E-NP: a warded lock refused the pick
    // The server was asked and did not say yes (a 4xx refusal, a network error, no answer): the
    // target stays locked, no unlock event fires and nothing opens. The callers say why.
    if (serverRefusedUnlock(serverResponse, method)) { lockable?.onOpenSettled?.(); return; }
    console.log('🔓 unlockTarget called:', { type, lockable, serverResponse });

    if (type === 'door') {
        // After unlocking, use the proper door unlock function
        // Pass roomData from server if available (avoids separate room API call)
        const roomData = serverResponse?.roomData;
        unlockDoor(lockable, roomData);

        // Emit door unlocked event
        console.log('🔓 Checking for eventDispatcher:', !!window.eventDispatcher);
        if (window.eventDispatcher) {
            const doorProps = lockable.doorProperties || {};
            console.log('🔓 Emitting door_unlocked event:', doorProps);
            window.eventDispatcher.emit('door_unlocked', {
                roomId: doorProps.roomId,
                connectedRoom: doorProps.connectedRoom,
                direction: doorProps.direction,
                lockType: doorProps.lockType,
                method: method || doorProps.lockType
            });
        }
    } else {
        // Handle item unlocking
        if (lockable.scenarioData) {
            lockable.scenarioData.locked = false;
            // A locked log terminal (a badge reader's log panel) has no contents to open as a container:
            // once unlocked it opens its log, so the swipe and the open are one tap. A late yes
            // (autoOpen false) or a terminal on a PC desktop is left for the player to open.
            // Only on a real yes: a refusal the swipe path swallowed (undefined answer with a server
            // to ask, or success:false) must not open the log onto that refusal. Locks disabled for
            // testing answer undefined by design. A knocked-out player cannot open a panel.
            const apiClient = window.ApiClient || window.APIClient;
            // Same condition as notifyServerUnlock: with no gameId the server was never asked.
            const asked = !!apiClient && !!window.breakEscapeConfig?.gameId;
            const answeredYes = serverResponse?.success !== false && (!asked || !!serverResponse || method === 'disabled');
            if (autoOpen && answeredYes && !window.playerIsKnockedOut?.() && !lockable.pcScreen && lockable.scenarioData.type === 'ops_log_terminal' && !lockable.scenarioData.contents) {
                window.expectPanelWithin?.(4000);
                opening = true;
                setTimeout(() => {
                    // Something else took over in the meantime: leave it for the player
                    const current = window.MinigameFramework?.currentMinigame;
                    if (current) {
                        onOpenDone?.();
                        // A second tap inside the window already opened this terminal's log: the
                        // held "Access Granted" would only show after the open answered the tap.
                        if (current._sceneType === 'ops-log' && current.params?.sprite === lockable) {
                            window.dropHeldUnlockFeedback?.(lockItemId(lockable));
                            firePendingRead(lockable);
                        }
                        return;
                    }
                    // Drop the held toast only when the log really opened; a knockout in the 500 ms
                    // window makes startMinigame refuse, and the toast then shows normally.
                    // The hold is released even if the opener throws (a scene constructor error).
                    let opened = false;
                    try {
                        opened = window.openOpsLogTerminal?.(lockable);
                    } finally {
                        // A terminal handed over from a container reads once its log is up
                        if (opened === true) firePendingRead(lockable);
                        onOpenDone?.();
                        if (opened === true && window.MinigameFramework?.currentMinigame) {
                            window.dropHeldUnlockFeedback?.(lockItemId(lockable));
                        } else {
                            window.clearExpectedPanel?.(); // nothing opened: release the held toast now, not after 4 s
                        }
                    }
                }, containerOpenDelayMs(lockable));
            }
            // Set new state for containers with contents. A break-in (topic clues) whose contents the
            // server stripped while it was locked opens too: its screen carries the picker, or says it is spent.
            if (lockable.scenarioData.contents || breakInStateOf(lockable.scenarioData.id)) {
                lockable.scenarioData.isUnlockedButNotCollected = true;
                
                // Clear the interaction indicator immediately since this is now unlocked
                if (lockable.interactionIndicator) {
                    // Stop any tweens on the indicator first
                    if (lockable.scene && lockable.scene.tweens) {
                        lockable.scene.tweens.killTweensOf(lockable.interactionIndicator);
                    }
                    lockable.interactionIndicator.destroy();
                    delete lockable.interactionIndicator;
                }
                
                // Emit item unlocked event
                if (window.eventDispatcher) {
                    window.eventDispatcher.emit('item_unlocked', {
                        itemId: lockable.scenarioData.id,
                        itemType: lockable.scenarioData.type,
                        itemName: lockable.scenarioData.name,
                        lockType: lockable.scenarioData.lockType,
                        method: method || lockable.scenarioData.lockType
                    });
                }

                // Locked containers arrive with their contents stripped, so the starter's
                // expectContainerAfterUnlock sets nothing; the toast can be released just before the
                // container opens below, pulled back and replayed on close (sis02: "Unlock Successful"
                // twice). Hold from here until it opens, unless no panel will open.
                if (autoOpen && containerPanelWillOpen(lockable.scenarioData)) window.expectPanelWithin?.(4000);

                // A "dispenses" container (a badge printer) hands its contents over at once; if that
                // fails it falls back to the container screen, so nothing is ever stuck behind it
                setTimeout(() => {
                    Promise.resolve(afterContainerUnlock(lockable.scenarioData, {
                        autoOpen,
                        openScreen: () => {
                            if (!window.handleContainerInteraction) return;
                            // The desktop or container opening is the feedback: drop this item's held
                            // "Password Accepted" so it is not replayed after the player closes it (fix 10)
                            window.dropHeldUnlockFeedback?.(lockItemId(lockable));
                            console.log('Auto-launching container minigame after unlock');
                            window.handleContainerInteraction(lockable);
                            // A container handed over from another's list reads now it is open
                            // (utils/read-action.js); a late yes (autoOpen false) leaves it unread
                            firePendingRead(lockable);
                        }
                    })).then((how) => { if (how === 'dispensed') firePendingRead(lockable); onOpenDone?.(); lockable.onOpenSettled?.(); }, () => { onOpenDone?.(); lockable.onOpenSettled?.(); }); // fix 7 R1: if nothing opened, a desktop hand-over returns at once
                }, containerOpenDelayMs(lockable)); // Small delay to ensure unlock message is shown (none from a PC desktop)

                return true; // Return early to prevent automatic collection
            }
        } else {
            lockable.locked = false;
            if (lockable.contents) {
                lockable.isUnlockedButNotCollected = true;

                // Clear the interaction indicator immediately since this is now unlocked
                if (lockable.interactionIndicator) {
                    // Stop any tweens on the indicator first
                    if (lockable.scene && lockable.scene.tweens) {
                        lockable.scene.tweens.killTweensOf(lockable.interactionIndicator);
                    }
                    lockable.interactionIndicator.destroy();
                    delete lockable.interactionIndicator;
                }

                // Emit item unlocked event
                if (window.eventDispatcher) {
                    window.eventDispatcher.emit('item_unlocked', {
                        itemId: lockable.id,
                        itemType: lockable.type || 'unknown',
                        itemName: lockable.name,
                        lockType: lockable.lockType
                    });
                }
                
                // Automatically launch container minigame after unlocking (same held-toast
                // window as the scenarioData branch above)
                if (autoOpen && window.handleContainerInteraction) window.expectPanelWithin?.(4000);
                setTimeout(() => {
                    if (autoOpen && window.handleContainerInteraction) {
                        window.dropHeldUnlockFeedback?.(lockItemId(lockable)); // the opening is the feedback (fix 10)
                        console.log('Auto-launching container minigame after unlock');
                        window.handleContainerInteraction(lockable);
                    }
                    onOpenDone?.();
                    lockable.onOpenSettled?.(); // fix 7 R1
                }, containerOpenDelayMs(lockable)); // Small delay to ensure unlock message is shown (none from a PC desktop)

                return true; // Return early to prevent automatic collection
            }
        }
    }
    console.log(`${type} unlocked successfully`);
    // A clue object's tap that ran its lock first goes on to the clue now it is open (interactions.js, R2 minor 3)
    if (type !== 'door' && !opening && typeof lockable?._afterUnlockTap === 'function') {
        const after = lockable._afterUnlockTap;
        lockable._afterUnlockTap = null;
        setTimeout(after, 0);
    }
    return opening || undefined;
}

// Export for global access
window.handleUnlock = handleUnlock;
window.getLockRequirementsForDoor = getLockRequirementsForDoor;
window.getLockRequirementsForItem = getLockRequirementsForItem;
window.unlockTarget = unlockTarget;
window.breakInStateOf = breakInStateOf;
window.openLoginPc = openLoginPc;
window.interactLoginPc = interactLoginPc;
window.pcInUseBy = pcInUseBy;
window.showPcInUse = showPcInUse;
window.openLoginSignIn = openLoginSignIn;
// The network screens (slice 9.3a): network-links.js looks openRemoteDesktop up on window
window.openRemoteSignIn = openRemoteSignIn;
window.openRemoteDesktop = openRemoteDesktop;
// Keyring K3c (8.3): keyring.js's Connect and a relay folder's close look this up on window
window.openRelayDesktop = openRelayDesktop;
// Keyring K4: keyring.js, network-links.js and a from desktop's folders look this up on window
window.openFromDesktop = openFromDesktop;
// Connect from the tray (keyring K3b): keyring.js looks this up on window, so it needs no import
window.openCredentialSignIn = openCredentialSignIn;

