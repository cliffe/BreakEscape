// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key through decorWords, so title and text agree.

// Room-set codes that lead an asset key ("aes_tool_trolley1"): dropped, they are not nouns.
// lw_/aw_/se_ and m09_/m10_ (any m plus two digits) are mission and set codes. The prefix needs
// its underscore, so security_monitor1 and server_rack1 are not eaten by se_. "lodge" (lodge_cable1) is a real word, so it is left alone.
// "office-misc-" (office-misc-fan2, also with underscores) is a set prefix too.
export const DECOR_SET_PREFIX = /^((aes|pnw|hq|qdc|hce|uni|zds|lw|aw|se|m\d{2})_|office[_-]misc[_-])/i;

// Facing words anywhere after the first word ("hospital_chair_north", "aw_chair_north_slate1").
// Left/right/side mirror one prop ("torch_left", "chair_waiting_right"); one-to-ten and alpha/beta/gamma
// are variant numbers spelled out ("genplate_two", "crate_alpha"). All go the way facing words go.
const DECOR_FACING_WORD = /^(north|south|east|west|left|right|side|one|two|three|four|five|six|seven|eight|nine|ten|alpha|beta|gamma)$/i;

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
    large: 'large', small: 'small', tall: 'tall', exec: 'executive', open: 'open',
    orange: 'orange', teal: 'teal', purple: 'purple', yellow: 'yellow', pink: 'pink', dark: 'dark',
    darkgray: 'dark grey', darkgrey: 'dark grey', darkgreen: 'dark green', slim: 'slim', round: 'round'
};

// Describers that also move to the front from the END of a longer key ("pin_cracker_large" ->
// "Large pin cracker", "exec_chair_black1" -> "Black executive chair"). Open and the sizes stay
// second-position only, and "room_*" floor keys never move: a trailing "open" is a state ("room_qdc_open"), not an adjective.
const DECOR_TRAILING_DESCRIBER = new Set(['white', 'black', 'grey', 'gray', 'red', 'blue', 'green', 'brown',
    'charcoal', 'slate', 'cream', 'large', 'small', 'tall', 'orange', 'teal', 'purple', 'yellow', 'pink',
    'dark', 'darkgray', 'darkgrey', 'darkgreen', 'slim', 'round']);

// Words shown differently: a joined word and the one acronym that is spelled out.
const DECOR_WORD_SHOWN = { smallplant: 'small plant', hdd: 'hard drive', smalldesk: 'small desk' };

// The words of an asset key: set prefix, variant number, separators, facing words and
// single-letter variant or facing tokens (lw_chair_e1, pnw_office_chair_m1, hq_locker_a1)
// removed (digits also trail inner words: pnw_console1_p2). Dashes break words like underscores
// (office-misc-lamp4). The first word is always kept so a key never empties out.
// Trailing digits are stripped from every word except a first word that is one letter plus
// digits ("aes_h2_detector1" -> "H2 detector", not "H detector"): there the digit is part of the name.
function stripDigits(word, isFirst) {
    if (isFirst && /^[a-z]\d+$/i.test(word)) return word;
    // "icon_deviceA": a capital variant letter stuck to a lower-case word
    return word.replace(/\d+$/, '').replace(/(?<=[a-z]{3})[A-Z]$/, '');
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
    const last = kept.length > 2 && first !== 'room' ? kept[kept.length - 1].toLowerCase() : '';
    if (!Object.hasOwn(DECOR_DESCRIBER, first) && Object.hasOwn(DECOR_DESCRIBER, next)) {
        kept.splice(0, 2, DECOR_DESCRIBER[next], kept[0]);
    } else if (DECOR_TRAILING_DESCRIBER.has(last)) {
        kept.pop();
        kept.unshift(DECOR_DESCRIBER[last]);
    }
    // "exec" is the one describer spelled out wherever it stands ("exec_desk1" -> "Executive desk")
    return kept.map(w => (w.toLowerCase() === 'exec' ? 'executive' : w)).join(' ');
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
    return `${decorArticle(words)} ${words}.`;
}

// Singular -s words, and abbreviations that end in s ("ups cabinet" is one cabinet).
const SINGULAR_S = /^(ups|ats|bms|hvs|pcs|gas|glass|canvas|class|bus|news|chassis|mattress|dress|press|cross|hss|ms|mrs|ss|us|iris|lens|oasis|virus)$/i;
// Mass nouns and pair nouns that have no "a"/"an".
const MASS_WORD = /^(bunting|stationery|equipment|rubbish|litter|hardware|furniture|luggage|paperwork|cutlery|glassware|foliage|scissors|pliers|tongs|binoculars|spectacles|sunglasses|trousers|jeans)$/i;
const LABELLED_FIRST_WORD = /^(sign|poster|whiteboard|console|lab|room|notice|banner|plaque|label)$/i;
function isPluralWord(w) {
    return /[a-z]{2}s$/i.test(w) && !/(ss|us|is)$/i.test(w) && !SINGULAR_S.test(w);
}

// "A"/"An" for one thing, "Some" for plurals and mass nouns ("Some pens.", "Some scissors.").
// The head noun is the last word ("coat hooks", "pegboard tools"), or the first when the last
// is only a state or shape ("chairs stacked", "shelves half"). Authored text never goes
// through here, so a scenario that wants another article writes its own observation.
export function decorArticle(words) {
    const list = String(words).trim().split(/\s+/);
    const last = list[list.length - 1];
    // "sign accounts", "poster ears", "room hq servers": the first word is the one thing, the rest labels it
    if (list.length > 1 && LABELLED_FIRST_WORD.test(list[0])) return /^[aeiou]/i.test(list[0]) ? 'An' : 'A';
    const head = list.length > 1 && /(ed|half)$/i.test(last) ? list.find(w => !Object.hasOwn(DECOR_DESCRIBER, w.toLowerCase())) : last;
    if (MASS_WORD.test(head) || isPluralWord(head)) return 'Some';
    return /^[aeiou]/i.test(list[0]) ? 'An' : 'A';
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
