// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key through decorWords, so title and text agree.

// Room-set codes that lead an asset key ("aes_tool_trolley1"): dropped, they are not nouns.
// lw_/aw_/se_ and m09_/m10_ (any m plus two digits) are mission and set codes. The prefix needs
// its underscore, so security_monitor1 and server_rack1 are not eaten by se_. "lodge" (lodge_cable1) is a real word, so it is left alone.
export const DECOR_SET_PREFIX = /^(aes|pnw|hq|qdc|hce|uni|zds|lw|aw|se|m\d{2})_/i;

// Facing words anywhere after the first word ("hospital_chair_north", "aw_chair_north_slate1").
const DECOR_FACING_WORD = /^(north|south|east|west)$/i;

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
    const all = String(key).replace(DECOR_SET_PREFIX, '').replace(/[_-]+/g, ' ').trim().split(/\s+/)
        .map((w, i) => stripDigits(w, i === 0)).filter(Boolean);
    const kept = all.filter((w, i) => i === 0 || !(w.length === 1 && /[a-z]/i.test(w) || DECOR_FACING_WORD.test(w)));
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
    const words = decorWords(name);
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
