/**
 * Which look a piece of written text is shown in: a sheet of paper pinned up (the porch
 * notice's style), or the classic look of the view that shows it.
 *
 *   paper    plain off-white sheet with a brass pin (the default)
 *   aged     tan sheet, torn and burnt edges, brass pin
 *   notepad  the classic spiral notepad (notes viewer, Notepad, Mission Brief)
 *   panel    the classic plain panel (examine view, gameDisplay popup)
 *
 * notepad and panel both mean "classic": a note marked panel opens on the notepad, an
 * observation marked notepad opens on the panel.
 *
 * Set on the scenario (top-level "noticeStyle") and on an object ("noticeStyle"); the object
 * wins. An unknown value is ignored, as if it were not set.
 *
 * Notes (the notes viewer, the player's Notepad, the Mission Brief) use paper by default.
 * Observations (the examine view and the gameDisplay popup) use paper only for something
 * written or posted (a notice, poster, sign, letter, memo, label, whiteboard and the like,
 * decided from the object's type and texture); everything else keeps the panel.
 *
 * Pure: no DOM, no window.
 */

export const NOTICE_STYLES = Object.freeze(['paper', 'aged', 'notepad', 'panel']);
export const DEFAULT_NOTICE_STYLE = 'paper';

// Words in an object's type or texture that mark it as written or posted. Matched against
// whole words of the name split at "_", "-", "." and "/" with trailing digits dropped, so
// "notice_board1" is notice + board and "keycard" is not "card".
export const WRITTEN_WORDS = Object.freeze(new Set([
    'notice', 'noticeboard', 'bulletin', 'poster', 'postit', 'placard', 'flyer', 'leaflet',
    'sign', 'signs', 'signage', 'doorcard', 'card',
    'letter', 'letters', 'memo', 'memos', 'envelope', 'printout', 'printouts', 'receipt',
    'label', 'labels', 'tag', 'sticker',
    'whiteboard', 'chalkboard', 'corkboard', 'pinboard', 'cork', 'rota', 'timetable', 'schedule',
    'note', 'notes', 'paper', 'papers', 'document', 'documents', 'form', 'certificate',
    'newspaper', 'calendar', 'map', 'chart', 'clipboard', 'evac', 'menu', 'ticket', 'checklist'
]));

/** The value as a known style, or null. Case and spaces are forgiven ("Aged " is aged). */
export function normaliseNoticeStyle(value) {
    if (typeof value !== 'string') return null;
    const v = value.trim().toLowerCase();
    return NOTICE_STYLES.includes(v) ? v : null;
}

/** Whole words of a type or texture name (a path keeps only its file name, no extension). */
export function nameWords(name) {
    if (typeof name !== 'string' || !name) return [];
    const base = name.split(/[?#]/)[0].split('/').pop().replace(/\.(png|jpe?g|gif|webp)$/i, '');
    return base.toLowerCase().split(/[_\-.\s]+/).map(w => w.replace(/\d+$/, '')).filter(Boolean);
}

/** Whether an object is something written or posted, from its type and texture. */
export function isWrittenObject(type, texture) {
    return [type, texture].some(n => nameWords(n).some(w => WRITTEN_WORDS.has(w)));
}

const classic = (style) => style === 'notepad' || style === 'panel';

/**
 * The look of a note in the notes viewer (a found note, a kept or filed note, the player's
 * Notepad, the Mission Brief): 'paper', 'aged' or 'notepad'.
 * @param {object|null} data the object's scenarioData (null for the Mission Brief)
 * @param {object|null} scenario the scenario (window.gameScenario)
 */
export function noteNoticeStyle(data, scenario) {
    const chosen = normaliseNoticeStyle(data?.noticeStyle) || normaliseNoticeStyle(scenario?.noticeStyle);
    if (!chosen) return DEFAULT_NOTICE_STYLE;
    return classic(chosen) ? 'notepad' : chosen;
}

/**
 * The look of an observation (the examine view, the gameDisplay popup): 'paper', 'aged' or
 * 'panel'.
 * @param {object|null} data the object's scenarioData
 * @param {object|null} scenario the scenario (window.gameScenario)
 * @param {string|null} texture the sprite's texture key or image path, when known
 */
export function observationNoticeStyle(data, scenario, texture = null) {
    const own = normaliseNoticeStyle(data?.noticeStyle);
    if (own) return classic(own) ? 'panel' : own;
    if (!isWrittenObject(data?.type, texture || data?.texture || data?.sprite)) return 'panel';
    const scen = normaliseNoticeStyle(scenario?.noticeStyle);
    if (!scen) return DEFAULT_NOTICE_STYLE;
    return classic(scen) ? 'panel' : scen;
}

/** The CSS class for a style: 'notice-paper', 'notice-aged', or '' for a classic look. */
export function noticeClass(style) {
    return style === 'paper' || style === 'aged' ? `notice-${style}` : '';
}
