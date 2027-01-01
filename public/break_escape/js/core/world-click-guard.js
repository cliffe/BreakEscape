// A click that closes a panel must not also act on the world under it. The X (or Continue)
// closes on `click`, after the press. A fast double-click, or a second tap while the panel
// is leaving, then lands its next press on the game canvas, where the X was: the scene's
// pointerdown would open whatever object sits there. The minigame manager stamps the time of
// every close (globalThis.__minigameClosedAt), as does gameConfirm; the scene drops a world press that follows a
// player-caused close (below) within GUARD_MS. No imports, so the manager can stay free of this file.
//
// Only a close that a press on the panel caused arms the guard: the press and its click are
// stamped (globalThis.__panelPressAt, notePanelPress, the latest wins) and must come at most
// PRESS_TO_CLOSE_MS before the close. Stamping the click too covers a phone hang-up, which
// closes on click after a 900 ms beat. A chat that closes by itself (a guard's last line plays out after the pick, Escape)
// leaves the player's next tap alone (PX m10J: the first tap after a guard chat closed was lost).
export const GUARD_MS = 350;
export const PRESS_TO_CLOSE_MS = 1200;

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/**
 * Capture-phase pointerdown and click listener: stamp a press on a panel (an X, a choice).
 * A canvas counts only inside a minigame (lockpicking, a portrait), never the game canvas.
 */
export function notePanelPress(event, now = clock()) {
    const target = event?.target;
    if (String(target?.tagName || '').toUpperCase() === 'CANVAS'
        && !(typeof target.closest === 'function' && target.closest('.minigame-container'))) return;
    globalThis.__panelPressAt = now;
}

export function swallowWorldPressAfterClose(now = clock(),
    closedAt = globalThis.__minigameClosedAt, pressAt = globalThis.__panelPressAt) {
    if (typeof closedAt !== 'number' || typeof pressAt !== 'number') return false;
    const sincePress = closedAt - pressAt;
    if (sincePress < 0 || sincePress > PRESS_TO_CLOSE_MS) return false;
    const dt = now - closedAt;
    return dt >= 0 && dt < GUARD_MS;
}
