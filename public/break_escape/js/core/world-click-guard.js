// A click that closes a panel must not also act on the world under it. The X (or Continue)
// closes on `click`, after the press. A fast double-click, or a second tap while the panel
// is leaving, then lands its next press on the game canvas, where the X was: the scene's
// pointerdown would open whatever object sits there. The minigame manager stamps the time of
// every close (globalThis.__minigameClosedAt); the scene drops a world press that follows it
// within GUARD_MS. No imports, so the manager can stay free of this file.
//
// Only a close that a press on the panel caused arms the guard: the press is stamped
// (globalThis.__panelPressAt, notePanelPress) and must come at most PRESS_TO_CLOSE_MS before the
// close. A chat that closes by itself (a guard's last line plays out after the pick, Escape)
// leaves the player's next tap alone (PX m10J: the first tap after a guard chat closed was lost).
export const GUARD_MS = 350;
export const PRESS_TO_CLOSE_MS = 1000;

const clock = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** Capture-phase listener: stamp a press on anything but the game canvas (a panel's X, a choice). */
export function notePanelPress(event, now = clock()) {
    if (String(event?.target?.tagName || '').toUpperCase() === 'CANVAS') return;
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
