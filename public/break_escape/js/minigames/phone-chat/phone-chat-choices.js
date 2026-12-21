/**
 * Phone-chat choice helpers: number-key shortcuts and the "more choices" scroll cue.
 * Kept free of DOM and game state so node tests can load it directly.
 *
 * @module phone-chat-choices
 */

/** Highest choice reachable with a number key (keys 1–9). */
export const MAX_QUICK_CHOICE = 9;

/**
 * Map a key to a zero-based choice index, or -1 when the key picks nothing.
 * @param {string} key - KeyboardEvent.key
 * @param {number} choiceCount - number of choices on screen
 */
export function choiceIndexFromKey(key, choiceCount) {
    if (typeof key !== 'string' || !/^[1-9]$/.test(key)) return -1;
    const index = Number(key) - 1;
    return index < choiceCount ? index : -1;
}

/**
 * Button text for a choice: "1. text" for the nine number-key choices, the same
 * labels person-chat shows, so the keys can be found from the screen.
 * @param {string} text - choice text (already display-formatted)
 * @param {number} index - zero-based position in the list
 */
export function numberedChoiceText(text, index) {
    return index < MAX_QUICK_CHOICE ? `${index + 1}. ${text}` : text;
}

/** A choice whose whole text is one pair of parentheses: a cosmetic stub ("(Close.)"). */
export const SILENT_STUB_RE = /^\s*\([^()]*\)\s*$/;

/**
 * True when the open menu is the contact's home stub: at least one choice, every choice a
 * silent stub, every choice from `homeKnot`. `choices` are raw ink Choice objects
 * ({ text, sourcePath } or { text, _sourcePath }).
 * @param {Array} choices
 * @param {string} homeKnot
 */
export function isHomeStubMenu(choices, homeKnot) {
    const home = String(homeKnot || '').split('.')[0];
    if (!home || !Array.isArray(choices) || choices.length === 0) return false;
    return choices.every((c) => {
        if (!c || !SILENT_STUB_RE.test(String(c.text ?? '').trim())) return false;
        const path = String(c.sourcePath || (c._sourcePath && c._sourcePath.toString()) || '');
        return path.split('.')[0] === home;
    });
}

/**
 * True when part of the choice list is hidden below the visible area.
 * @param {{scrollTop:number, clientHeight:number, scrollHeight:number}} el
 */
export function hasHiddenChoicesBelow(el) {
    if (!el) return false;
    // 2px slack absorbs sub-pixel rounding at the end of the list
    return el.scrollTop + el.clientHeight < el.scrollHeight - 2;
}

/** Ink tag on a choices-only knot that keeps its menu open when a newer message arrives. */
export const KEEP_OPEN_TAG = 'keep_open';

/** True for `# keep_open`, with optional trailing text (`# keep_open: reason`). */
export function isKeepOpenTag(tag) {
    const t = String(tag).trim().toLowerCase();
    return t === KEEP_OPEN_TAG || (t.startsWith(KEEP_OPEN_TAG) && /^[\s:\-]/.test(t.slice(KEEP_OPEN_TAG.length)));
}

/**
 * Whether an unanswered menu should lapse because a newer message reached its thread.
 * A menu is choices-only when the last row of the thread that came from the story is the
 * player's own choice (the menu printed nothing of its own). It has been overtaken when a text
 * or bark from the contact (timed or isBark) sits after that row. Call rows are skipped: a
 * missed call is not a message to answer. A menu with lines of its own, a thread with no player
 * row, or a knot carrying #keep_open never lapses.
 * @param {Array<{type?:string, timed?:boolean, isBark?:boolean}>} rows - the saved thread, oldest first
 * @param {{keepOpen?: boolean}} [opts]
 */
export function menuShouldLapse(rows, { keepOpen = false } = {}) {
    if (keepOpen || !Array.isArray(rows)) return false;
    let newer = 0;
    for (let i = rows.length - 1; i >= 0; i--) {
        const row = rows[i];
        if (!row) continue;
        if (row.type === 'call') continue;
        if (row.type === 'npc' && (row.timed || row.isBark)) { newer++; continue; }
        return newer > 0 && row.type === 'player';
    }
    return false;
}
