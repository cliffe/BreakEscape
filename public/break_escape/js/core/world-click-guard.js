// A click that closes a panel must not also act on the world under it. The X (or Continue)
// closes on `click`, after the press. A fast double-click, or a second tap while the panel
// is leaving, then lands its next press on the game canvas, where the X was: the scene's
// pointerdown would open whatever object sits there. The minigame manager stamps the time of
// every close (globalThis.__minigameClosedAt); the scene drops a world press that follows it
// within GUARD_MS. No imports, so the manager can stay free of this file.
export const GUARD_MS = 350;

export function swallowWorldPressAfterClose(now = (typeof performance !== 'undefined' ? performance.now() : Date.now()),
    closedAt = globalThis.__minigameClosedAt) {
    if (typeof closedAt !== 'number') return false;
    const dt = now - closedAt;
    return dt >= 0 && dt < GUARD_MS;
}
