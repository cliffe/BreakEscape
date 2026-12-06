// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key the same way so title and text agree.

// Default hover text for decor: "drug_trolley1" -> "A drug trolley."
// The site-set prefix on an asset name is dropped, so "aes_tool_trolley1" reads
// "A tool trolley.", not "An aes tool trolley." (m04 engine regression F6).
export const DECOR_SET_PREFIX = /^(aes|pnw|hq|qdc|hce|uni|zds)_/i;

export function describeDecor(name) {
    const words = String(name).replace(DECOR_SET_PREFIX, '').replace(/\d+$/, '').replace(/[_-]+/g, ' ').trim();
    return `${/^[aeiou]/i.test(words) ? 'An' : 'A'} ${words}.`;
}

// A trailing facing token on an asset key ("hospital_chair_north", "lw_chair_n1").
const DECOR_DIRECTION_TAIL = /(?:^|[_\-\s])(?:north|south|east|west|n|s|e|w)$/i;

// Title for the toast: "hospital_chair_north" -> "Hospital chair". Same words as
// describeDecor, minus the trailing facing and variant number, first letter capitalised.
// Display only: the object's type and id keep the raw asset key.
export function decorDisplayName(key) {
    if (typeof key !== 'string') return 'Object';
    let words = key.replace(DECOR_SET_PREFIX, '').replace(/\d+$/, '').replace(/[_-]+/g, ' ').trim();
    const trimmed = words.replace(DECOR_DIRECTION_TAIL, '').trim();
    if (trimmed) words = trimmed;
    if (!words) return 'Object';
    return words.charAt(0).toUpperCase() + words.slice(1);
}
