/**
 * A mouse press on a HUD control does not give it keyboard focus.
 *
 * A focused button keeps Space and Enter (core/player.js keysBelongToUi), so after a click on the
 * objectives toggle, Space pressed the toggle again instead of jumping (m04 R4 N2). This is the
 * casebook button's mousedown preventDefault (casebook-button.js), applied once to every HUD
 * control: the click still fires, but focus stays where it was. Keyboard users who Tab to a
 * control still press it with Enter or Space, since only pointer presses are affected.
 *
 * Not for minigames, dialogs or menus: their controls are inside their own roots, which are not
 * listed here, and they own every key while open anyway.
 */

/** The HUD's own roots: the objectives panel, the doom bar and its card, the menu, avatar and combat buttons, the inventory tray and its All items panel. */
export const HUD_ROOTS = [
    '#objectives-panel', '#doom-bar', '#doom-card', '#hud-menu-button',
    '#player-hud-buttons', '#combat-buttons', '#inventory-container', '#inventory-more', '#tray-panel', '#tray-panel-shade'
].join(', ');

/** What a press would focus: buttons, links and anything given a tabindex. */
const FOCUSABLE = 'button, a[href], [tabindex]:not([tabindex="-1"])';

/** True when a pointer press on this target should not move focus. Pure; tested. */
export function pressKeepsFocus(event) {
    if (!event || event.button !== 0) return false;
    const target = event.target;
    if (!target || typeof target.closest !== 'function') return false;
    // Typing controls still take focus from a click (none are in the HUD today)
    if (target.closest('input, textarea, select, [contenteditable]:not([contenteditable="false"])')) return false;
    return !!(target.closest(HUD_ROOTS) && target.closest(FOCUSABLE));
}

export function startHudPointerFocus(doc = document) {
    if (!doc || doc.__hudPointerFocus) return;
    doc.__hudPointerFocus = true;
    doc.addEventListener('mousedown', (e) => { if (pressKeepsFocus(e)) e.preventDefault(); }, true);
    // Any press on the HUD (an item's menu, a consumable) ends a waiting walk, which never reaches the
    // game canvas. Acts only while a walk waits, and leaves the press alone (player.js endWaitingWalk)
    doc.addEventListener('pointerdown', (e) => {
        if (e.target?.closest?.(HUD_ROOTS)) globalThis.window?.endWaitingWalk?.();
    }, true);
}
