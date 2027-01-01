// A container item's read, taken out of container-minigame.js unchanged (it imports and re-exports it), so the
// console's session shell can apply the read a `cat` of a desktop file makes without importing the whole desktop.

import { applySetVariables, readSetVariables, interactionWarningKey, recordWifiCardSeen } from './read-action.js';

/**
 * A container item's read: its onRead.setVariable (or onPickup's), then item_picked_up for an
 * item that is read in place. A note is announced only once the server has stored it, so who
 * emits depends on the route:
 *  - viewer route (readable note with text) that the return on close adds: the world handler
 *    (takeable) or the return (takeNoteAndAnnounce) emits, once, after the add;
 *  - a takeable note with no readable text goes through takeItem: its caller emits after the add
 *    answers ok (addToInventory emits nothing for notes), so this returns true;
 *  - a takeable item of another type: addToInventory emits when it is stored;
 *  - anything else (a note read in place) is not added, so it emits here.
 * An item with no read action does nothing. Returns whether the caller owes the note's emit.
 */
export function applyContainerItemRead(item) {
    if (!applySetVariables(readSetVariables(item), { log: '📖 onRead.setVariable' })) return false;
    const isNote = /^notes\d*$/.test(item.type);
    const viewerRoute = isNote && item.readable && item.text;
    if (viewerRoute && item.takeable === true) return false;
    if (item.takeable && !isNote) return false;
    if (item.takeable && isNote) return true;
    window.eventDispatcher?.emit(`item_picked_up:${item.type}`, {
        itemType: item.type,
        itemName: item.name,
        itemId: item.id || item.name,
        collectionGroup: item.collection_group || null,
        roomId: window.currentPlayerRoom
    });
    return false;
}

/**
 * A desktop file or note whose text the console's session shell printed: what a click that opens it on the desktop
 * does (handleInteractiveItem): the keyring's "in file" mark, the read above, and for a readable note the Notepad copy
 * the notes viewer makes (none for a filed note; addReadNoteToNotepad adds no twin on a re-read). The text is the
 * item's own; nothing is stored anywhere else.
 */
export function readInShell(item) {
    if (!item || typeof item !== 'object' || warningUnanswered(item)) return;
    try { window.keyring?.noteOpened?.(item.id); } catch (e) { /* no keyring */ }
    applyContainerItemRead(item);
    // A fixed text (any text file; a card kept out of the Notepad) the desktop's reader records as seen
    recordWifiCardSeen(item, item.text);
    const filed = typeof item.storeIn === 'string' && item.storeIn.trim() !== '';
    if (/^notes\d*$/.test(item.type) && item.readable && typeof item.text === 'string' && item.text !== '' && !filed) {
        const obs = typeof item.observations === 'string' ? item.observations : '';
        window.addReadNoteToNotepad?.(item, item.text, obs);
    }
}

/**
 * Whether the desktop would ask an item's interactionWarning before opening it: one is set and its answer is not
 * recorded (maybeInteractionWarning's test). An item with no id never has its answer recorded, so it always asks.
 */
export function warningUnanswered(item, win = (typeof window !== 'undefined' ? window : undefined)) {
    const w = item?.interactionWarning;
    if (!w || typeof w !== 'object') return false;
    if (!item.id) return true;
    const vars = win?.gameState?.globalVariables;
    return !(vars && vars[interactionWarningKey({ scenarioData: item })]);
}
