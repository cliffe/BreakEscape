// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key through decorWords, so title and text agree.

// Room-set codes that lead an asset key ("aes_tool_trolley1"): dropped, they are not nouns.
// lw_/aw_/se_ and m09_/m10_ (any m plus two digits) are mission and set codes. The prefix needs
// its underscore, so security_monitor1 and server_rack1 are not eaten by se_. "lodge" (lodge_cable1) is a real word, so it is left alone.
// "office-misc-" (office-misc-fan2, also with underscores) is a set prefix too. "lodge_gb_" is the lodge tileset prefix
// (lodge_gb_coat_hooks1); plain "lodge_" stays because the lodge is part of the name there.
export const DECOR_SET_PREFIX = /^((aes|pnw|hq|qdc|hce|uni|zds|lw|aw|se|m\d{2})_|lodge_gb_|office[_-]misc[_-])/i;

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
    darkgray: 'dark grey', darkgrey: 'dark grey', darkgreen: 'dark green', slim: 'slim', round: 'round',
    stacked: 'stacked', taped: 'taped', empty: 'empty', mahogany: 'mahogany', steel: 'steel'
};

// Describers that also move to the front from the END of a longer key ("pin_cracker_large" ->
// "Large pin cracker", "exec_chair_black1" -> "Black executive chair"). Open and the sizes stay
// second-position only, and "room_*" floor keys never move: a trailing "open" is a state ("room_qdc_open"), not an adjective.
const DECOR_TRAILING_DESCRIBER = new Set(['white', 'black', 'grey', 'gray', 'red', 'blue', 'green', 'brown',
    'charcoal', 'slate', 'cream', 'large', 'small', 'tall', 'orange', 'teal', 'purple', 'yellow', 'pink',
    'dark', 'darkgray', 'darkgrey', 'darkgreen', 'slim', 'round', 'stacked', 'taped', 'empty', 'mahogany', 'steel']);

// Words shown differently: a joined word and the one acronym that is spelled out.
const DECOR_WORD_SHOWN = {
    smallplant: 'small plant', hdd: 'hard drive', smalldesk: 'small desk', checkin: 'check-in', hivis: 'hi-vis',
    xray: 'x-ray', legalpad: 'legal pad', plantlog: 'plant log', postit: 'post-it', whitehat: 'white hat',
    whitepaper: 'white paper', sanitizer: 'sanitiser', elec: 'electrical', ctrl: 'control', batrack: 'battery rack'
};

// Acronyms keep their capitals wherever they are a whole word ("pc_locked" -> "PC locked"). Floor
// "room_*" keys are left alone: their set codes (hce, qdc) are not acronyms we spell out.
const DECOR_ACRONYM = Object.fromEntries(['pc', 'cctv', 'usb', 'tv', 'it', 'hr', 'ceo', 'atm', 'ups', 'led', 'lcd', 'ac',
    'aed', 'ats', 'ble', 'bms', 'bp', 'cnc', 'dvr', 'ehr', 'esd', 'hsm', 'hv', 'iv', 'kvm', 'ncsc', 'nerc', 'ppe', 'qr',
    'scada', 'siem', 'sis', 'soc', 'vm', 'vpn', 'ap', 'pos', 'id', 'hq'].map(a => [a, a.toUpperCase()]));
Object.assign(DECOR_ACRONYM, { wifi: 'WiFi', pcs: 'PCs', phd: 'PhD', badusb: 'BadUSB' });

// Names that stay capitalised inside a longer name ("poster_report_merrin_sallow").
const DECOR_PROPER = Object.fromEntries(['brightwell', 'carrholme', 'merrin', 'sallow', 'quayholt', 'tarrowby', 'ahmed',
    'pryce', 'kowalski', 'chen', 'okafor', 'friendface'].map(n => [n, n.charAt(0).toUpperCase() + n.slice(1)]));
const DECOR_HONORIFIC = { mr: 'Mr', mrs: 'Mrs', ms: 'Ms', dr: 'Dr' };

// Keys whose name no rule produces, matched on the lower-case words once prefixes and numbers are gone.
const DECOR_NAME_OVERRIDE = {
    'shelves half': 'half-stocked shelves',      // m09_shelves_half1 shows boxes on only some shelves
    'chair waiting': 'waiting room chair',       // chair-waiting-left/right: a wooden-armed chair
    'filing steel': 'steel filing cabinet',
    'plant flat pot': 'potted plant',
    'planter fig': 'fig planter',
    'printer 3d': '3D printer',
    'mesh low': 'low mesh',
    'doctors bag': "doctor's bag",
    'bankers lamp': "banker's lamp",
    'desk ceo': 'CEO desk',
    'banner soc': 'SOC banner'
};

// "logo_brightwell" -> "Brightwell logo", "keycard-ceo" -> "CEO keycard": the first word names the kind, the rest the owner.
const DECOR_KIND_LAST = new Set(['logo', 'keycard']);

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
    const joined = kept.join(' ').toLowerCase();
    if (Object.hasOwn(DECOR_NAME_OVERRIDE, joined)) return shownWords(DECOR_NAME_OVERRIDE[joined].split(' '));
    const hon = kept.findIndex((w, i) => i > 0 && Object.hasOwn(DECOR_HONORIFIC, w.toLowerCase()) && kept[i + 1]);
    if (hon > 0) {
        // "bed_mr_ahmed" -> "Mr Ahmed's bed"
        const owner = `${DECOR_HONORIFIC[kept[hon].toLowerCase()]} ${kept[hon + 1].charAt(0).toUpperCase()}${kept[hon + 1].slice(1)}'s`;
        return shownWords([owner, ...kept.slice(0, hon), ...kept.slice(hon + 2)]);
    }
    if (kept.length > 1 && DECOR_KIND_LAST.has(kept[0].toLowerCase())) kept.push(kept.shift());
    const first = kept[0].toLowerCase();
    // Trailing describers move to the front one at a time ("chairs_stacked_slate" -> "Stacked slate chairs").
    if (first !== 'room') {
        while (kept.length > 2 && DECOR_TRAILING_DESCRIBER.has(kept[kept.length - 1].toLowerCase())) {
            kept.unshift(DECOR_DESCRIBER[kept.pop().toLowerCase()]);
        }
    }
    const next = kept.length > 1 ? kept[1].toLowerCase() : '';
    if (!Object.hasOwn(DECOR_DESCRIBER, kept[0].toLowerCase()) && Object.hasOwn(DECOR_DESCRIBER, next)) {
        kept.splice(0, 2, DECOR_DESCRIBER[next], kept[0]);
    }
    // "exec" is the one describer spelled out wherever it stands ("exec_desk1" -> "Executive desk")
    return shownWords(kept.map(w => (w.toLowerCase() === 'exec' ? 'executive' : w)));
}

// Acronyms and proper names regain their capitals; every other word is left as written.
function shownWords(list) {
    const isRoom = list[0].toLowerCase() === 'room';
    return list.map(w => {
        const lower = w.toLowerCase();
        if (!isRoom && Object.hasOwn(DECOR_ACRONYM, lower)) return DECOR_ACRONYM[lower];
        return !isRoom && Object.hasOwn(DECOR_PROPER, lower) ? DECOR_PROPER[lower] : w;
    }).join(' ');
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
    // "Mr Ahmed's bed." names its owner, so it takes no article.
    if (/^(Mr|Mrs|Ms|Dr) [^ ]+'s /.test(words)) return `${words}.`;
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
    if (list.length > 1 && LABELLED_FIRST_WORD.test(list[0])) return startsWithVowelSound(list[0]) ? 'An' : 'A';
    const head = list.length > 1 && /(ed|half)$/i.test(last) ? list.find(w => !Object.hasOwn(DECOR_DESCRIBER, w.toLowerCase())) : last;
    if (MASS_WORD.test(head) || isPluralWord(head)) return 'Some';
    return startsWithVowelSound(list[0]) ? 'An' : 'A';
}

// "An ATS", "A UPS", "A SCADA": acronyms spoken as letters take the article of their first letter's name.
const SPOKEN_AS_WORD = /^(SCADA|SIEM|SOC|NERC)$/;
function startsWithVowelSound(word) {
    if (/^[A-Z]{2,}$/.test(word) && !SPOKEN_AS_WORD.test(word)) return /^[AEFHILMNORSX]/.test(word);
    return /^[aeiou]/i.test(word);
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
