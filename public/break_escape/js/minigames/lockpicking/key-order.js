/**
 * The order the key picker offers keys in:
 *   1. unused keys picked up in the room the player is standing in, newest first
 *   2. the other unused keys, in inventory (pickup) order
 *   3. keys the player has opened something with, marked "Used"
 *
 * Only what the player has seen goes in: which lock is in front of them is never an input, and
 * nothing here is logged.
 *
 * The saved game keeps the inventory in pickup order, but not the room a key came from or which
 * key opened a lock, so those two are kept in localStorage (be-key-history:<gameId>). A key with
 * no record (another browser, an older save) sorts in group 2.
 *
 * Imports nothing. Other code calls window.keyOrder?.
 */

let entries = null;
let storedAs = null;
let turning = null; // the key that turned in the lock, until the unlock is confirmed

const storageKey = () => {
    const gameId = window.breakEscapeConfig?.gameId;
    return `be-key-history:${gameId == null ? 'local' : gameId}`;
};

/** The record for this game; memory alone when storage is blocked. */
function load() {
    const now = storageKey();
    if (entries && storedAs === now) return entries;
    storedAs = now;
    entries = new Map();
    try {
        const saved = JSON.parse(window.localStorage.getItem(now) || '[]');
        for (const [id, value] of saved) entries.set(id, value || {});
    } catch (e) { /* blocked or broken: start empty */ }
    return entries;
}

function note(id, change) {
    const store = load();
    store.set(id, { ...store.get(id), ...change });
    try { window.localStorage.setItem(storedAs, JSON.stringify([...store])); } catch (e) { /* full or off */ }
}

// A key is known by its name and the lock it was made for, which an inventory item and a
// picker entry (whose id is that lock) both carry, before and after a reload.
const identity = (name, lockRef) => JSON.stringify([name ?? null, lockRef ?? null]);
const pickerIdentity = (key) => identity(key?.name, key?.id);

/** A key item (its scenarioData) has just been picked up in this room. */
export function pickedUp(data, roomId) {
    if (!data || !roomId) return;
    note(identity(data.name, data.opens_lock ?? data.key_id), { room: roomId });
}

/** A picker key turned in the lock. It counts as used once opened() follows. */
export function turned(key) {
    if (!key) return;
    turning = pickerIdentity(key);
    // With no game on the server there is nothing more to wait for
    if (!window.breakEscapeConfig?.gameId) opened(true);
}

/** The answer to a key unlock: true when the lock opened. */
export function opened(success) {
    if (success && turning) note(turning, { used: true });
    turning = null;
}

export const isUsed = (key) => !!load().get(pickerIdentity(key))?.used;

/** A new list of picker keys in the order to offer them. `keys` is in pickup order. */
export function orderKeys(keys, roomId = window.currentPlayerRoom) {
    const store = load();
    const here = [], others = [], used = [];
    for (const key of keys) {
        const record = store.get(pickerIdentity(key));
        if (record?.used) used.push(key);
        else if (roomId && record?.room === roomId) here.push(key);
        else others.push(key);
    }
    return [...here.reverse(), ...others, ...used];
}

if (typeof window !== 'undefined') window.keyOrder = { pickedUp, turned, opened, isUsed, orderKeys };
