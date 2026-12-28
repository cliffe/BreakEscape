/**
 * The casebook's "new" count: how many held clues the board has not yet shown, as a badge on the carried
 * deduction casebook's own tray slot (the casebook is in the bag's kit row, which is its way in). Nothing
 * is stored here: the count is read from the deduction runtime (held intel globals against the ded_seen:*
 * globals), so a reload restores it. It also takes away the HUD button an older page may have left.
 *
 * Imports nothing.
 */

const OLD_BUTTON_ID = 'hud-casebook-button';

/** The first held case-file item that opens the deduction board, or null. */
export function heldCasebook(w = window) {
    const items = w.inventory?.items;
    if (!Array.isArray(items)) return null;
    return items.find((el) => el?.scenarioData?.type === 'case-file'
        && el.scenarioData.minigameData?.mode === 'deduction') || null;
}

export function badgeText(count) {
    return count > 9 ? '9+' : String(count);
}

export function startCasebookButton(doc = document, w = window) {
    if (w.__casebookButtonStarted) return w.__casebookButtonStarted;
    let registered = false;
    let scheduled = false;

    doc.getElementById(OLD_BUTTON_ID)?.remove();

    function rule(item) {
        if (!w.deductionRuntime || item !== heldCasebook(w)) return null;
        const count = Number(w.deductionRuntime.unseenCount?.() || 0);
        return count > 0 ? { badge: count } : null;
    }

    /** The tray registry may not be there yet: tried again on each event until it is. */
    function attach() {
        if (registered || typeof w.registerTrayRule !== 'function') return;
        registered = true;
        w.registerTrayRule(rule);
    }

    function refresh() {
        scheduled = false;
        attach();
        w.refreshInventoryTray?.();
    }

    /** Batched to one redraw per tick. */
    function schedule() {
        if (scheduled) return;
        scheduled = true;
        Promise.resolve().then(refresh);
    }

    const d = w.eventDispatcher;
    if (d?.on) {
        for (const name of ['global_variable_changed:se_intel_*', 'global_variable_changed:ded_seen:*',
            'minigame_ended', 'game_loaded']) d.on(name, schedule);
        // The tray refresh emits this one, so it only attaches: asking for a refresh here would loop
        d.on('inventory_changed', attach);
    }
    attach();
    try { w.deductionRuntime?.loadSettled?.().then(refresh, () => {}); } catch (e) { /* the next event refreshes */ }
    w.__casebookButtonStarted = { refresh, schedule };
    return w.__casebookButtonStarted;
}
