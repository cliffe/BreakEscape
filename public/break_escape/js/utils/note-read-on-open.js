// readOnOpen notes: a handed-over note whose onRead setVariable waits until the player first
// opens it in the notes minigame. The pending action lives on the note record itself
// (note.pendingRead), so it is saved with the note: a reload between hand-over and open
// leaves it pending, a reload after the open leaves nothing to fire.
// Default (item.readOnOpen absent) behaviour is unchanged: callers apply onRead at once.

/**
 * The wording of a note as it is handed over (an NPC's gift, a reward): its textVariants and
 * observationVariants are resolved from the globals of that moment, as a note read in the world is.
 * Observations with no variants of their own stay as written: the resolver's default lines for a
 * searched object ("Nothing here you don't already have.") are not for a gift.
 * window.resolveObjectField is set by utils/conditional-text.js; without it the raw text is used.
 * @returns {{text: string, observations: string}}
 */
export function handedNoteWording(item, win = (typeof window !== 'undefined' ? window : null)) {
    const pick = (field, variants) => (Array.isArray(variants) && variants.length && win?.resolveObjectField
        ? win.resolveObjectField(item, field, null)
        : item?.[field]) || '';
    return { text: pick('text', item?.textVariants), observations: pick('observations', item?.observationVariants) };
}

/** The setVariable map a handed-over item defers, or null when it does not defer. */
export function deferredReadAction(item) {
    if (!item || item.readOnOpen !== true) return null;
    const action = item.onRead || item.onPickup;
    const setVariable = action?.setVariable;
    if (!setVariable || typeof setVariable !== 'object') return null;
    return setVariable;
}

/**
 * Mark a note as holding a deferred read. Only a note that has not been opened yet takes the mark
 * (addNote returns the existing note, read = true, for a duplicate hand-over), so a second
 * hand-over of a note already opened never re-arms it.
 * @returns {boolean} true when the note is now pending
 */
export function markPendingRead(note, setVariable) {
    if (!note || !setVariable || note.read === true) return false;
    if (note.pendingRead) return true;
    note.pendingRead = { setVariable: { ...setVariable } };
    return true;
}

/**
 * Fire a note's pending read, once. The mark is cleared before anything runs, so a second
 * display of the same note (or a re-entrant call from a listener) does nothing.
 * @returns {boolean} true when it fired now
 */
export function fireNoteReadOnOpen(note, win = (typeof window !== 'undefined' ? window : null)) {
    const pending = note?.pendingRead;
    if (!pending) return false;
    delete note.pendingRead;
    const vars = win?.gameState?.globalVariables;
    if (!vars || !pending.setVariable) return true;
    // Every key is written before any is announced: jsonb sorts the keys, so a row
    // on one key must already see the others.
    const announce = [];
    Object.entries(pending.setVariable).forEach(([varName, value]) => {
        const oldValue = vars[varName];
        vars[varName] = value;
        win.npcConversationStateManager?.broadcastGlobalVariableChange?.(varName, value, null);
        announce.push({ name: varName, value, oldValue });
    });
    // A key a listener has since changed is skipped: that write announced itself.
    announce.forEach(data => {
        if (Object.is(vars[data.name], data.value)) win.eventDispatcher?.emit?.(`global_variable_changed:${data.name}`, data);
    });
    return true;
}
