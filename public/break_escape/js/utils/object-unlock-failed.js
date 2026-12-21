// object_unlock_failed: a wrong guess at a lockable that is not a door (door_unlock_failed
// covers doors). A scenario's NPCs and tasks can react to it, for instance a guard who notices
// repeated wrong keys. The event gives nothing away: no guess, no answer, no pin or cut values,
// and nothing about how close the guess was.
import { lockScopeRefusalLine } from './lock-scope-refusal.js';

/**
 * Was this server answer to a key or pick attempt a plain wrong-guess refusal? False for a
 * network error, no answer, a cancelled second step, a switched-off or expired lock and a room
 * not reached yet: none of those is the player being wrong.
 */
export function isWrongGuessRefusal(serverResponse) {
    if (!serverResponse || serverResponse.networkError || serverResponse.secondStepCancelled) return false;
    if (serverResponse.notPickable || serverResponse.refused !== true) return false;
    if (serverResponse.reason === 'room_not_reachable') return false;
    if (lockScopeRefusalLine(serverResponse.error)) return false;
    return true;
}

/**
 * Emit object_unlock_failed and object_unlock_failed:<objectId>. Payload is exactly
 * { objectId, roomId, lockType, method, reason }. Returns the payload, or null when nothing
 * was emitted (no dispatcher, or no object id).
 */
export function emitObjectUnlockFailed(dispatcher, { objectId, roomId, lockType, method, reason }) {
    if (!dispatcher || !objectId) return null;
    const payload = { objectId, roomId: roomId || null, lockType: lockType || null, method: method || null, reason: reason || null };
    dispatcher.emit('object_unlock_failed', payload);
    dispatcher.emit(`object_unlock_failed:${objectId}`, payload);
    return payload;
}
