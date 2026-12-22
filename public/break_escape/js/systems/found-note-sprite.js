/**
 * The small picture of a note the player finds.
 *
 * notes5 (the spiral pad with the word "Notes" on it) is the player's own Notepad. A note found
 * in a room, a container or an NPC's hands used to share that picture, either because the
 * scenario named it (type or sprite "notes5") or because a plain "notes" item landed on a map's
 * notes5 slot. Those are now drawn as a loose sheet that matches the sheet the note opens on
 * (notice-style.js, css/notes.css): found_note_paper or found_note_aged, by the note's
 * noticeStyle (the object's, then the scenario's, then paper). "notepad" and "panel" mean the
 * classic look of a view, which for this picture would be the word again, so they give paper.
 *
 * Every other key is returned unchanged: only notes5 is swapped, and never for the Notepad.
 *
 * Pure: no DOM, no window. Callers pass window.gameScenario.
 */
import { normaliseNoticeStyle } from './notice-style.js';

/** The Notepad's own picture, and the one key this helper swaps. */
export const NOTEPAD_PICTURE = 'notes5';

/** The found-note pictures, by notice style. */
export const FOUND_NOTE_PICTURES = Object.freeze({ paper: 'found_note_paper', aged: 'found_note_aged' });

/** Whether a texture key is one of the found-note pictures. */
export function isFoundNotePicture(key) {
    return Object.values(FOUND_NOTE_PICTURES).includes(key);
}

/** Whether this item is the player's own Notepad (client notepadItemData, server NOTEPAD_ITEM). */
export function isPlayerNotepad(data) {
    return data?.type === 'notepad';
}

/** 'paper' or 'aged': the object's noticeStyle, then the scenario's, then paper. */
export function foundNoteStyle(data, scenario) {
    const chosen = normaliseNoticeStyle(data?.noticeStyle) || normaliseNoticeStyle(scenario?.noticeStyle);
    return chosen === 'aged' ? 'aged' : 'paper';
}

/**
 * The picture key to draw an item with.
 * @param {string} key the key the item would be drawn with (its sprite, its type, a map slot's image)
 * @param {object|null} data the item's scenario data (null for a map decoration with none)
 * @param {object|null} scenario the scenario (window.gameScenario)
 */
export function foundNotePictureKey(key, data, scenario) {
    if (key !== NOTEPAD_PICTURE || isPlayerNotepad(data)) return key;
    return FOUND_NOTE_PICTURES[foundNoteStyle(data, scenario)];
}

/**
 * Where a swapped picture sits in a map slot drawn for notes5: centred across the slot and
 * standing on its foot, so the note keeps the slot's base line (depth sorts on the foot).
 * Returns the offset to add to the slot's top-left; 0, 0 when the picture is not smaller.
 */
export function slotFitOffset(slotWidth, slotHeight, width, height) {
    const dx = Math.max(0, Math.floor(((slotWidth || 0) - (width || 0)) / 2));
    const dy = Math.max(0, Math.round((slotHeight || 0) - (height || 0)));
    return { dx, dy };
}
