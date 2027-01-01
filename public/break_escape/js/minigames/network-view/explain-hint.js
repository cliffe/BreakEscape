/**
 * Whether the "Lines marked ?" hint (terminal-log-lines.js) is still to be shown in this game: it is done with
 * once any note is opened. Kept per game, in memory and in localStorage when that works. Outside a game (no
 * `breakEscapeConfig.gameId`) there is no hint.
 */
export const HINT_KEY = 'breakEscape.consoleExplainHint.';

// Games whose hint is done with, for when storage fails
const SEEN = new Set();

function gameKey() {
    try {
        const id = globalThis.window?.breakEscapeConfig?.gameId;
        return id !== undefined && id !== null && String(id) !== '' ? String(id) : null;
    } catch (e) { return null; }
}

function store() {
    try { return globalThis.window?.localStorage ?? null; } catch (e) { return null; }
}

export function hintWanted() {
    const game = gameKey();
    if (game === null || SEEN.has(game)) return false;
    try { return !store()?.getItem(HINT_KEY + game); } catch (e) { return true; }
}

export function hintDone() {
    const game = gameKey();
    if (game === null) return;
    SEEN.add(game);
    try { store()?.setItem(HINT_KEY + game, '1'); } catch (e) { /* full or blocked storage: memory still has it */ }
}
