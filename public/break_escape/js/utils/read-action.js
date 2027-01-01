// An object's read action: `onRead.setVariable`, or `onPickup.setVariable` where a caller
// accepts it as the fallback. Every place that applies a read (container-minigame.js
// handleInteractiveItem, the interactions.js readable branches, the ransomware_display lock in
// unlock-system.js) writes and announces through applySetVariables, so they cannot drift apart.
//
// A container click on an item that is not open yet (locked, or behind an unanswered
// interactionWarning) does not read it at once: the hand-off sprite carries the read as
// `_pendingRead`, and firePendingRead runs it when the item really opens (interactions.js,
// once past the warning, lock and stage gates, or when triggerOnInteract fires;
// unlock-system.js, when a container screen or log terminal opens or a container dispenses;
// the ransomware_display lock, when its screen opens). A
// declined warning or a cancelled lock reads nothing; the next click asks again, so the read
// is never lost. Reloads need no saved state: the server keeps the lock and the warning's
// answer, and the click after a reload reads the item if it is open by then.
// A waited read's events therefore follow that click's object_interacted.
// A lockType "login" item never waits: it stays `locked: true` for good and its session opens
// it, so it reads at the click. Do the same for any future lock that never clears `locked`.

function defaultWin() {
    if (typeof window !== 'undefined') return window;
    return typeof globalThis !== 'undefined' ? globalThis : null;
}

/**
 * The setVariable map an item's read applies, or null.
 * @param {object} item scenario data (or a sprite that carries the fields itself)
 * @param {{ pickupFallback?: boolean }} opts pickupFallback: onPickup counts when there is no onRead
 */
export function readSetVariables(item, { pickupFallback = true } = {}) {
    if (!item) return null;
    const action = pickupFallback ? (item.onRead || item.onPickup) : item.onRead;
    const setVariable = action?.setVariable;
    return setVariable && typeof setVariable === 'object' ? setVariable : null;
}

/**
 * Write a setVariable map into the globals, tell NPC ink, then announce each key.
 * Every key is written before any is announced: jsonb sorts the keys, so a row on one key must
 * already see the others. A key a listener has since changed is skipped: that write announced
 * itself.
 * @param {object|null} setVariable
 * @param {{ win?: object, log?: string|null }} opts log: a console prefix for each key, or none
 * @returns {boolean} true when the globals were written
 */
export function applySetVariables(setVariable, { win = defaultWin(), log = null } = {}) {
    const vars = win?.gameState?.globalVariables;
    if (!setVariable || typeof setVariable !== 'object' || !vars) return false;
    const announce = [];
    Object.entries(setVariable).forEach(([varName, value]) => {
        const oldValue = vars[varName];
        vars[varName] = value;
        if (log) console.log(`${log}: ${varName} = ${value}`);
        win.npcConversationStateManager?.broadcastGlobalVariableChange?.(varName, value, null);
        if (win.eventDispatcher) announce.push({ name: varName, value, oldValue });
    });
    announce.forEach(data => {
        if (Object.is(vars[data.name], data.value)) win.eventDispatcher?.emit?.(`global_variable_changed:${data.name}`, data);
    });
    return true;
}

/**
 * The global that records an interactionWarning's answer for an object; interactions.js uses it.
 * An object with no id is keyed by its sprite's objectId, then its name.
 */
export function interactionWarningKey(sprite) {
    const d = sprite?.scenarioData || {};
    const id = d.id || sprite?.objectId || d.name || 'object';
    return 'iw_' + String(id).replace(/[^A-Za-z0-9_]/g, '_') + '_answered';
}

/**
 * Whether a container click on this item may be stopped before the item opens: it is locked, or
 * it carries an interactionWarning not yet answered. Its read then waits (firePendingRead).
 * A container's hand-off sprite has a fresh objectId on every click, so a warning on an item
 * with no id is never recorded as answered: such an item always waits, and reads once the
 * warning's Proceed (or no dialog to ask with) lets it open.
 */
export function readWaitsForOpen(item, win = defaultWin()) {
    if (!item || item.lockType === 'login') return false;
    if (item.locked === true) return true;
    const w = item.interactionWarning;
    if (!w || typeof w !== 'object') return false;
    if (!item.id) return true;
    const vars = win?.gameState?.globalVariables;
    return !(vars && vars[interactionWarningKey({ scenarioData: item })]);
}

/** Put a read on a hand-off sprite, to run once when the item opens. */
export function setPendingRead(sprite, fn) {
    if (!sprite || typeof fn !== 'function') return;
    sprite._pendingRead = fn;
}

/**
 * Run a sprite's waiting read, once. The mark is cleared before it runs, so a listener that
 * re-enters (or a second open of the same sprite) does nothing.
 * @returns {boolean} true when a read ran now
 */
export function firePendingRead(sprite) {
    const fn = sprite?._pendingRead;
    if (typeof fn !== 'function') return false;
    sprite._pendingRead = null;
    fn();
    return true;
}

/**
 * The wifiCardsSeen record for a fixed text read in place (review R1 M3): a card with addToNotes false, or any fixed
 * text file, whose id the server keeps only for such an object holding a Wi-Fi key that it has served. interactions.js
 * runs it on every tap that shows the text; the console's session shell runs it when `cat` prints a desktop file.
 */
export function recordWifiCardSeen(data, resolvedText, win = defaultWin()) {
    if (!data || !resolvedText || data.takeable === true || !win?.gameState) return;
    if (!(data.readable || data.type === 'text_file')) return;
    if (!(data.addToNotes === false || data.type === 'text_file')) return;
    if (typeof data.id !== 'string' || !data.id) return;
    const seen = (win.gameState.wifiCardsSeen ||= {});
    if (seen[data.id] === true) return;
    seen[data.id] = true;
    // The capture log asks for the found keys a moment later (its tray badge)
    win.eventDispatcher?.emit?.('wifi_card_seen', { id: data.id });
}
