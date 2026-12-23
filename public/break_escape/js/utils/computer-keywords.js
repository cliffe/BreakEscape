// Which objects are computers, for the screens that draw one (code review R1 m3).
// One keyword list for both checks:
// - the container's desktop mode (container-minigame.js shouldUseDesktopMode) looks for a
//   keyword anywhere in the object's name, type and sprite name, so "IT Monitoring
//   Station" and "cctv_monitors1" open as desktops;
// - the password screen (password-minigame.js passwordScreenKind) reads the type and the
//   sprite name only, and a keyword must be a whole segment (pc3, mail_terminal,
//   security_console), so a door named "Server Room" or a room type "room_servers" keeps
//   the plain panel.
export const COMPUTER_KEYWORDS = Object.freeze([
    'computer', 'pc', 'laptop', 'desktop', 'terminal', 'workstation',
    'tablet', 'ipad', 'surface', 'monitor', 'screen', 'display',
    'server', 'mainframe', 'console', 'kiosk', 'smartboard', 'smartscreen'
]);

/** True when any keyword appears anywhere in the text (the desktop-mode test). */
export function mentionsComputer(text) {
    const t = String(text || '').toLowerCase();
    return COMPUTER_KEYWORDS.some((k) => t.includes(k));
}

// A keyword as a whole segment between start, end, _, - or a space, trailing digits allowed.
const SEGMENT = new RegExp(`(^|[_\\-\\s])(${COMPUTER_KEYWORDS.join('|')})\\d*($|[_\\-\\s])`);

/** True when a type or sprite name has a keyword as a whole segment (the password-screen test). */
export function isComputerType(text) {
    return SEGMENT.test(String(text || '').toLowerCase());
}

// bag, briefcase, suitcase, handbag or backpack, with its colour and numbered variants
// (bag13, suitcase-1, briefcase-red-1).
const BAG_TYPE = /^(bag|briefcase|suitcase|handbag|backpack)(-[a-z]+)?-?\d*$/;

/**
 * True when an object's type is a bag. A bag never gets the computer frame, whatever words
 * its name or sprite holds ("tablet case"); a sign-in lock is judged by the caller.
 */
export function isBagType(type) {
    return BAG_TYPE.test(String(type || '').toLowerCase());
}

// The look of the PC monitor frame (pc-monitor.js mountPcMonitor's `device`): a rack unit for
// a server, a pale case with a badge slot for a public kiosk, today's desk monitor otherwise.
// Read from whole words of the name, type and sprite (pc3 and network_rack1 count as pc and
// rack), so "IT Monitoring Station" stays a desk PC. Rules, in order:
// - a laptop, tablet or phone (by type, sprite or name) keeps its own look: null;
// - a name that calls it a desk machine (PC, workstation, desktop, computer, monitor): null;
// - kiosk: the word kiosk anywhere, or a badge printer or badge station by name;
// - server: server, mainframe, console, terminal or rack in the name, or server, rack,
//   mainframe, scada or historian in the type or sprite (m07's scada_historian).
const PORTABLE_WORDS = new Set(['laptop', 'tablet', 'ipad', 'surface', 'phone', 'smartphone', 'mobile']);
const DESK_NAME_WORDS = new Set(['pc', 'workstation', 'desktop', 'computer', 'monitor', 'imac']);
const KIOSK_WORDS = new Set(['kiosk']);
const BADGE_DEVICE_WORDS = new Set(['printer', 'station']);
const SERVER_NAME_WORDS = new Set(['server', 'servers', 'mainframe', 'console', 'terminal', 'rack']);
const SERVER_ART_WORDS = new Set(['server', 'servers', 'rack', 'mainframe', 'scada', 'historian']);

/** The whole words of a name, type or sprite, lower case, trailing digits dropped (pc3 -> pc). */
function wordsOf(text) {
    return String(text || '').toLowerCase().split(/[^a-z0-9]+/)
        .map((w) => w.replace(/\d+$/, '')).filter(Boolean);
}

/**
 * 'server', 'kiosk' or null (today's desk monitor) for an object that opens in the PC monitor
 * frame, from its { name, type, sprite } (scenarioData will do). Pure: no window, no DOM.
 */
export function computerDevice(data) {
    if (!data || typeof data !== 'object') return null;
    const name = wordsOf(data.name);
    const art = [...wordsOf(data.type), ...wordsOf(data.sprite)];
    const all = [...name, ...art];
    if (all.some((w) => PORTABLE_WORDS.has(w))) return null;
    if (name.some((w) => DESK_NAME_WORDS.has(w))) return null;
    if (all.some((w) => KIOSK_WORDS.has(w))) return 'kiosk';
    if (name.includes('badge') && name.some((w) => BADGE_DEVICE_WORDS.has(w))) return 'kiosk';
    if (name.some((w) => SERVER_NAME_WORDS.has(w))) return 'server';
    if (art.some((w) => SERVER_ART_WORDS.has(w))) return 'server';
    return null;
}
