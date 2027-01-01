/**
 * CONSOLE CLOCK (HACK1 slice D1)
 * ==============================
 * The one place the Terminal reads the clock: when a request went out and how long its answer took,
 * for nmap's start and done lines, and the day a game's console first opened (advisory ids and dates). The formatter and the generators stay pure and take the times
 * through `env`. Outside a game (no `breakEscapeConfig.gameId`, as in the node tests) there is no
 * clock, so output depends only on the view; tests set one with `_setClock`.
 */
function gameClock() {
    try {
        const id = globalThis.window?.breakEscapeConfig?.gameId;
        return id !== undefined && id !== null && String(id) !== '' ? Date.now() : NaN;
    } catch (e) { return NaN; }
}

let clock = gameClock;

/** Milliseconds now, or NaN when the clock cannot be read. */
export function nowMs() {
    try {
        const t = clock();
        return Number.isFinite(t) ? t : NaN;
    } catch (e) { return NaN; }
}

/** The player's local day now as `YYYY-MM-DD` (the advisory start day), or null when the clock cannot be read. */
export function todayDay() {
    const t = nowMs();
    if (!Number.isFinite(t)) return null;
    const d = new Date(t);
    const pad = (n, w = 2) => String(n).padStart(w, '0');
    return `${pad(d.getFullYear(), 4)}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/** Tests: a fixed clock (a function returning milliseconds); anything else puts the game's back. */
export function _setClock(fn) {
    clock = typeof fn === 'function' ? fn : gameClock;
}
