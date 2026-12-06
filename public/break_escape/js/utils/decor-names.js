// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key through decorWords, so title and text agree.

// Room-set codes that lead an asset key ("aes_tool_trolley1"): dropped, they are not nouns.
// lw_/aw_/se_ and m09_/m10_ (any m plus two digits) are mission and set codes. The prefix needs
// its underscore, so security_monitor1 and server_rack1 are not eaten by se_. "lodge" (lodge_cable1) is a real word, so it is left alone.
// "office-misc-" (office-misc-fan2, also with underscores) is a set prefix too.
export const DECOR_SET_PREFIX = /^((aes|pnw|hq|qdc|hce|uni|zds|lw|aw|se|m\d{2})_|office[_-]misc[_-])/i;

// Facing words anywhere after the first word ("hospital_chair_north", "aw_chair_north_slate1").
const DECOR_FACING_WORD = /^(north|south|east|west)$/i;

// File-naming fragments after the first word (chair-white-2-rotate6, plant-large11-top-ani3,
// "shelves flip"). A bare number token is dropped by stripDigits (it leaves nothing). They only
// go when they are a whole token: "laptop" and "desktop" are single words and never match, and the
// first word is never cut, so "top_shelf" keeps "Top".
const DECOR_FILE_FRAGMENT = /^(rotate|ani|top|flip|sheet|displacement)$/i;

// Describing words that go before a noun-first key: "chair-white-1" -> "White chair",
// "box_open" -> "Open box". Value is the word shown (UK spelling, "exec" spelled out).
const DECOR_DESCRIBER = {
    white: 'white', black: 'black', grey: 'grey', gray: 'grey', red: 'red', blue: 'blue',
    green: 'green', brown: 'brown', charcoal: 'charcoal', slate: 'slate', cream: 'cream',
    large: 'large', small: 'small', tall: 'tall', exec: 'executive', open: 'open'
};

// Words shown differently: a joined word and the one acronym that is spelled out.
const DECOR_WORD_SHOWN = { smallplant: 'small plant', hdd: 'hard drive' };

// The words of an asset key: set prefix, variant number, separators, facing words and
// single-letter variant or facing tokens (lw_chair_e1, pnw_office_chair_m1, hq_locker_a1)
// removed (digits also trail inner words: pnw_console1_p2). Dashes break words like underscores
// (office-misc-lamp4). The first word is always kept so a key never empties out.
// Trailing digits are stripped from every word except a first word that is one letter plus
// digits ("aes_h2_detector1" -> "H2 detector", not "H detector"): there the digit is part of the name.
function stripDigits(word, isFirst) {
    if (isFirst && /^[a-z]\d+$/i.test(word)) return word;
    return word.replace(/\d+$/, '');
}

function decorWords(key) {
    const all = String(key).replace(/\.aseprite$/i, '').replace(DECOR_SET_PREFIX, '').replace(/[_-]+/g, ' ').trim().split(/\s+/)
        .map((w, i) => stripDigits(w, i === 0)).filter(Boolean)
        .map(w => DECOR_WORD_SHOWN[w.toLowerCase()] || w);
    const kept = all.filter((w, i) => i === 0 || !(w.length === 1 && /[a-z]/i.test(w) || DECOR_FACING_WORD.test(w)
        || DECOR_FILE_FRAGMENT.test(w)));
    if (!kept.length) return '';
    const first = kept[0].toLowerCase();
    const next = kept.length > 1 ? kept[1].toLowerCase() : '';
    if (!Object.hasOwn(DECOR_DESCRIBER, first) && Object.hasOwn(DECOR_DESCRIBER, next)) {
        kept.splice(0, 2, DECOR_DESCRIBER[next], kept[0]);
    }
    return kept.join(' ');
}

// The `type` kept on undressed decor: the image name cut at its first dash, trailing digits
// dropped ("office-misc-lamp4" -> "office"). Container desktop-mode keyword matching and
// scenario conditions read it, so it stays as it was. Display names use the full image name.
export function decorTypeKey(imageName) {
    return String(imageName).replace(/-.*$/, '').replace(/\d+$/, '');
}

// Default hover text for decor: "drug_trolley1" -> "A drug trolley."
// The site-set prefix on an asset name is dropped, so "aes_tool_trolley1" reads
// "A tool trolley.", not "An aes tool trolley." (m04 engine regression F6).
// A trailing facing or variant letter is dropped too: "hospital_chair_north" -> "A hospital chair."
export function describeDecor(name) {
    const words = decorWords(name) || 'object';
    return `${/^[aeiou]/i.test(words) ? 'An' : 'A'} ${words}.`;
}

// Title for the toast: "hospital_chair_north" -> "Hospital chair". Same words as
// describeDecor, first letter capitalised. Display only: the object's type and id keep
// the raw asset key.
export function decorDisplayName(key) {
    if (typeof key !== 'string') return 'Object';
    const words = decorWords(key);
    if (!words) return 'Object';
    return words.charAt(0).toUpperCase() + words.slice(1);
}
