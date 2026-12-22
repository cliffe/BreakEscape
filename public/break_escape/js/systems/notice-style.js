/**
 * Which look a piece of written text is shown in: a sheet of paper pinned up (the porch
 * notice's style), or the classic look of the view that shows it.
 *
 *   paper    plain off-white sheet with a brass pin (the default)
 *   aged     tan sheet, torn and burnt edges, brass pin
 *   notepad  the classic spiral notepad (notes viewer); in the player's Notepad, written on the page
 *   panel    the classic plain panel (examine view, gameDisplay popup)
 *
 * notepad and panel both mean "classic": a note marked panel opens on the notepad, an
 * observation marked notepad opens on the panel.
 *
 * Set on the scenario (top-level "noticeStyle") and on an object ("noticeStyle"); the object
 * wins. An unknown value is ignored, as if it were not set.
 *
 * Notes use paper by default. A found note opens as the sheet and is stuck into the player's
 * Notepad; the Mission Brief, what the game wrote and notepad/panel notes are written on the
 * page (notebookPageLook).
 * Observations (the examine view and the gameDisplay popup) use paper only for something
 * written or posted on paper (a notice, poster, sign, letter, memo, label and the like,
 * decided from the object's type and texture); everything else, whiteboards and chalkboards
 * included, keeps the panel.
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
    'label', 'labels', 'sticker',
    'corkboard', 'pinboard', 'cork', 'rota', 'timetable', 'schedule',
    'note', 'notes', 'paper', 'papers', 'document', 'documents', 'form', 'certificate',
    'newspaper', 'calendar', 'map', 'chart', 'clipboard', 'evac', 'menu', 'ticket', 'checklist'
]));

// A name holding one of these is a device or a solid thing, whatever else it says (a PC whose
// texture is pc1_locked_note, a paper tray, a leaflet holder, a chart screen).
export const SOLID_WORDS = Object.freeze(new Set([
    'pc', 'laptop', 'workstation', 'terminal', 'screen', 'screens', 'monitor', 'phone', 'tablet',
    'kiosk', 'reader', 'server', 'helpdesk', 'keycard', 'rfid', 'cloner', 'tray', 'holder', 'shredder'
]));

// "card" alone is a printed card (a QR card, a guest Wi-Fi card, a technique card); with one of
// these beside it, it is a plastic or electronic one.
export const PLASTIC_CARD_WORDS = Object.freeze(new Set([
    'access', 'id', 'bank', 'credit', 'debit', 'sim', 'sd', 'key', 'smart', 'memory', 'swipe'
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
    const names = [nameWords(type), nameWords(texture)];
    if (names.some(words => words.some(w => SOLID_WORDS.has(w)))) return false;
    return names.some(words => {
        const plastic = words.some(w => PLASTIC_CARD_WORDS.has(w));
        return words.some(w => WRITTEN_WORDS.has(w) && !(plastic && w === 'card'));
    });
}

const classic = (style) => style === 'notepad' || style === 'panel';

/**
 * The look of a note opened on its own in the notes viewer (a found, kept or filed note, the
 * Mission Brief): 'paper', 'aged' or 'notepad'. notebookPageLook covers the player's Notepad.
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

// Notes the game itself writes into the Notepad, told apart by their titles (helpers.js,
// inventory.js, social-intel.js, npc-workarounds.js, mail-bridge.js, phone-chat). Nothing saved marks a found note, so a
// note with any other title counts as a found sheet of paper.
export const NOTEBOOK_WRITTEN_TITLES = Object.freeze(new Set([
    'Mission Brief', 'Notepad', 'Credential captured', 'Contact List'
]));
export const NOTEBOOK_WRITTEN_PREFIXES = Object.freeze(['Evidence: ', 'Hearsay: ', 'Overheard: ', 'Chat: ']);

/**
 * How a note sits on a page of the player's Notepad (the spiral notebook):
 *   'paper' or 'aged'  a found sheet stuck into the page
 *   'written'          written straight on the page: the Mission Brief, the Notepad's own
 *                      first page, evidence, hearsay, overheard and chat notes, the contact list,
 *                      a captured credential, notes an NPC wrote (source 'npc'), the Notepad item
 *                      itself (type 'notepad'), and a note marked noticeStyle notepad or panel
 * @param {object|null} note a collected note ({ title, text, noticeStyle?, source? })
 * @param {object|null} scenario the scenario (window.gameScenario)
 */
export function notebookPageLook(note, scenario) {
    if (!note || typeof note !== 'object') return 'written';
    if (note.source === 'npc' || note.type === 'notepad') return 'written';
    const title = typeof note.title === 'string' ? note.title
        : (typeof note.name === 'string' ? note.name : '');
    if (NOTEBOOK_WRITTEN_TITLES.has(title)) return 'written';
    if (NOTEBOOK_WRITTEN_PREFIXES.some(p => title.startsWith(p))) return 'written';
    const style = noteNoticeStyle(note, scenario);
    return style === 'notepad' ? 'written' : style;
}
