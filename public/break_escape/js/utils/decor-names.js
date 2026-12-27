// Default text for undressed room decor (no authored name or observations).
// describeDecor builds the hover/observation sentence; decorDisplayName builds the
// toast title. Both read the asset key through decorWords, so title and text agree.

// Room-set codes that lead an asset key ("aes_tool_trolley1"): dropped, they are not nouns.
// lw_/aw_/se_ and m09_/m10_ (any m plus two digits) are mission and set codes; camp_<letter>_ is a campaign art set. The prefix needs
// its underscore, so security_monitor1 and server_rack1 are not eaten by se_. "lodge" (lodge_cable1) is a real word, so it is left alone.
// "office-misc-" (office-misc-fan2, also with underscores) is a set prefix too. "lodge_gb_" is the lodge tileset prefix
// (lodge_gb_coat_hooks1); plain "lodge_" stays because the lodge is part of the name there.
export const DECOR_SET_PREFIX = /^((aes|pnw|hq|qdc|hce|uni|zds|lw|aw|se|m\d{2}|camp_[a-z])_|lodge_gb_|office[_-]misc[_-])/i;

// Facing words anywhere after the first word ("hospital_chair_north", "aw_chair_north_slate1").
// Left/right/side mirror one prop ("torch_left", "chair_waiting_right"); one-to-ten and alpha/beta/gamma
// are variant numbers spelled out ("genplate_two", "crate_alpha"). "back" is the chair seen from behind
// ("exec_chair_back1" -> "Executive chair"). "flat" is the lying-down drawing of the same device
// ("keylogger_flat" -> "Keylogger"). All go the way facing words go.
const DECOR_FACING_WORD = /^(north|south|east|west|left|right|side|one|two|three|four|five|six|seven|eight|nine|ten|alpha|beta|gamma|back|flat)$/i;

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
const DECOR_TRAILING_DESCRIBER = new Set(Object.keys(DECOR_DESCRIBER).filter(w => w !== 'open' && w !== 'exec'));

// Words shown differently: a joined word and the one acronym that is spelled out.
const DECOR_WORD_SHOWN = {
    smallplant: 'small plant', hdd: 'hard drive', smalldesk: 'small desk', checkin: 'check-in', signin: 'sign-in', hivis: 'hi-vis',
    xray: 'X-ray', legalpad: 'legal pad', plantlog: 'plant log', postit: 'post-it', whitehat: 'white hat',
    whitepaper: 'white paper', sanitizer: 'sanitiser', elec: 'electrical', ctrl: 'control', batrack: 'battery rack', keepclear: 'keep clear', blueteam: 'blue team', firedoor: 'fire door', doorcard: 'door card', kitroom: 'kit room', evac: 'evacuation'
};

// Acronyms keep their capitals wherever they are a whole word ("pc_locked" -> "Locked PC"). Floor
// "room_*" keys are left alone: their set codes (hce, qdc) are not acronyms we spell out. Room floors are map
// data and never a hover name, so the raw codes ("Room aw quayholt") are harmless; tidy them here if one ever reaches a player.
// Short entries that are also ordinary words (ups, pos, soc, ac, ap, id, it) are safe only because no real key
// uses them as the plain word; the test "ambiguous acronyms" lists every key they apply to, so a new key shows up there.
const DECOR_ACRONYM = Object.fromEntries(['pc', 'cctv', 'usb', 'tv', 'it', 'hr', 'ceo', 'atm', 'ups', 'led', 'lcd', 'ac',
    'aed', 'ats', 'ble', 'bms', 'bp', 'cnc', 'dvr', 'ehr', 'esd', 'hsm', 'hv', 'iv', 'kvm', 'ncsc', 'nerc', 'ppe', 'qr',
    'scada', 'siem', 'sis', 'soc', 'vm', 'vpn', 'ap', 'pos', 'id', 'hq', 'osint', 'rfid'].map(a => [a, a.toUpperCase()]));
Object.assign(DECOR_ACRONYM, { wifi: 'WiFi', pcs: 'PCS', entropy: 'ENTROPY', phd: 'PhD', badusb: 'BadUSB', safetynet: 'SAFETYNET' });

// Names that stay capitalised inside a longer name ("poster_report_merrin_sallow").
const DECOR_PROPER = Object.fromEntries(['brightwell', 'carrholme', 'merrin', 'sallow', 'quayholt', 'tarrowby', 'ahmed',
    'pryce', 'kowalski', 'chen', 'okafor', 'friendface', 'kali', 'victoria', 'pi', 'enigma', 'bluetooth'].map(n => [n, n.charAt(0).toUpperCase() + n.slice(1)]));
const DECOR_HONORIFIC = { mr: 'Mr', mrs: 'Mrs', ms: 'Ms', dr: 'Dr' };

// "Owner goes first": a key that names a kind and then who it belongs to ("logo_brightwell", "keycard-ceo",
// "desk_ceo1", "banner_soc1", "phone_friendface", "bed_mr_ahmed", "poster_report_quayholt", "console_pos")
// reads "Brightwell logo", "CEO keycard", "Mr Ahmed's bed", "Quayholt report poster". It applies only when
// the key ends in an acronym or a known proper name (or a role word in DECOR_OWNER_ROLE): "logo_sign" is a sign
// that bears a logo and stays "Logo sign".
const DECOR_OWNER_KIND = new Set(['logo', 'keycard', 'desk', 'banner', 'bed', 'phone', 'console', 'poster']);
const DECOR_OWNER_ROLE = new Set(['security', 'maintenance']);   // keycard-security, keycard-maintenance

// "poster_ears" -> "Ears poster", "sign_accounts" -> "Accounts sign": the first word names the kind and the rest says what it shows.
const DECOR_LABEL_KIND = new Set(['poster', 'sign', 'whiteboard']);

// A state or placement word at the END of a key moves to the front as an adjective: "pc_locked" -> "Locked PC",
// "pnw_countdown_armed1" -> "Armed countdown", "rogue_ap_planted" -> "Planted rogue AP". Value is the word shown.
const DECOR_STATE = {
    locked: 'locked', off: 'switched-off', on: 'switched-on', closed: 'closed', running: 'running', armed: 'armed',
    aborted: 'aborted', tucked: 'tucked-away', planted: 'planted', taken: 'taken', isolated: 'isolated',
    ransomware: 'ransomware-hit', propped: 'propped', named: 'named'
};

// Keys whose name no rule produces, matched on the lower-case words once prefixes, numbers, facing words and file
// fragments are gone and DECOR_WORD_SHOWN has rewritten the rest. So 'white paper frame' needs whitepaper in
// DECOR_WORD_SHOWN, 'plant pot' needs flat in DECOR_FACING_WORD: edit one table and check the other.
const DECOR_NAME_OVERRIDE = {
    'shelves half': 'half-stocked shelves',      // m09_shelves_half1 shows boxes on only some shelves
    'chair waiting': 'waiting room chair',       // chair-waiting-left/right: a wooden-armed chair
    'filing steel': 'steel filing cabinet',
    'plant pot': 'potted plant',               // plant-flat-pot1: 'flat' is dropped first,
    'planter fig': 'fig planter',
    'printer 3d': '3D printer',
    'mesh low': 'low mesh',
    'doctors bag': "doctor's bag",
    'bankers lamp': "banker's lamp",
    'one way mirror': 'one-way mirror',
    'intel chair': 'task chair',                 // hq_intel_chair_n1: the same grey S1 chair as the ops floor's, a seat at the intel console
    'ops feed': 'camera feeds',                  // hq_ops_feed1: four camera views, 2x2
    'ops clocks': 'world clocks',               // hq_ops_clocks1: the 36 px London / New York / Tokyo strip
    'evidence pinboard': 'photo and note pinboard',   // hq_evidence_pinboard1: photos, index cards, red string
    'poster ears': 'ear poster',                 // hq_poster_ears1: an ear and "SHH"
    'usb badusb': 'BadUSB stick',                // usb_badusb_flat: the lying-down drawing, 'flat' is dropped
    'vm launcher kali': 'Kali VM launcher',
    'pc break': 'PC on break',                   // pc1_break: a coffee cup on the screen
    'pc locked note': 'locked PC with note',     // pc1_locked_note: a yellow sticky note on the screen
    'network dropbox planted cabinet': 'network dropbox in cabinet',
    'recording': 'recording sign',
    'recording on': 'lit recording sign',
    'disposition': 'disposition board',
    'disposition awaiting': 'disposition board, awaiting',
    'disposition handover': 'disposition board, handover',
    'disposition retained': 'disposition board, retained',
    'thermometer high': 'high-reading thermometer',
    'thermometer low': 'low-reading thermometer',
    'notes clip': 'clipboard notes',
    'notes ledger': 'ledger notes',
    'notes legal pad': 'legal pad notes',
    'notes notebook': 'notebook',
    'notes plant log': 'plant log',
    'notes post-it': 'post-it note',
    'evidence wall named': 'evidence wall, suspect named',
    'pc desktop': 'desktop PC',
    'pc desktop locked': 'locked desktop PC',
    'pc locked isolated': 'isolated locked PC',
    'lodge lost property': 'lost property',
    'phd frame': 'framed PhD',
    'white paper frame': 'framed white paper',
    'victoria portrait': 'portrait of Victoria',
    'porter desk': "porter's desk",
    'kid drawing': "child's drawing",
    'gloves box': 'glove box',
    'field screen curve': 'curved field screen',
    'lab rules': 'lab rules notice',
    'icon device': 'device',                     // icon_deviceA / icon_deviceB
    'notice qr parking': 'QR parking notice',
    'two person sign': 'two-person sign',
    'drinks vending': 'drinks vending machine',
    'vm launcher desktop': 'desktop VM launcher',
    'enigma': 'enigma machine',                  // hq_enigma1: an Enigma under glass (DECOR_PROPER capitalises it)
    'first aid': 'first aid bag',                // aes_first_aid1: a green bag with a cross
    'suppression': 'gas suppression cabinet',    // aes_suppression1: red cylinders in a cabinet
    'backup recovery': 'backup recovery screen', // two monitors on a purple desktop
    'dual auth': 'dual auth screen',
    'cctv': 'CCTV camera',                       // aes_cctv1
    'hv danger': 'HV danger sign',
    'espresso': 'espresso machine',
    'usb': 'USB stick',
    'splice': 'cable splice box',                // pnw_splice1: a small black box
    'mimic': 'mimic panel',                      // pnw_mimic1: a row of green and red lights
    'usb storage swivel taken': 'empty USB slot',            // the sprite is blank: the stick has gone
    'power socket drop off': 'power socket, light off',      // as the live drop, minus the red light
};

// Whole-key overrides for the same words under different set codes (lower case, trailing digits gone): the two
// sign_post sprites are different signs. Checked before the set prefix is stripped.
const DECOR_KEY_OVERRIDE = {
    lw_sign_post: 'post room sign',              // lw_sign_post1: a wall sign reading POST ROOM
    m10_sign_post: 'guard post sign',            // m10_sign_post1: a wall sign reading GUARD POST
    m01_vdm_sign: 'company sign',                // m01_vdm_sign1: the Viral Dynamics Media wall sign
    m01_signin_stand: 'visitor screen',          // m01_signin_stand1: a decorative tablet kiosk, not the sign-in log
    m01_heart_poster: 'company poster',          // m01_heart_poster1: a heart print on the open-plan office wall
    m01_play_poster: 'video poster',             // m01_play_poster1: a play-button print on the same office's wall
    m01_conf_table: 'meeting table',             // m01_conf_table1: the conference table, the meeting's leftovers on it
    m01_conf_side_table: 'refreshments',         // m01_conf_side_table1: a cabinet with coffee, cups and pastries
    m01_conf_screen: 'pitch screen',             // m01_conf_screen1: a wall screen showing a pitch slide
    m01_conf_whiteboard: 'storyboard',           // m01_conf_whiteboard1: a whiteboard with a storyboard sketched on it
    m01_conf_clock: 'wall clock',                // m01_conf_clock1
    // campaign art sets (m01, m02 rooms): named for what the sprite shows
    camp_b_counter_kettle: 'kitchen counter',
    camp_b_counter_sink: 'kitchen sink',
    camp_b_lunch: 'packed lunch',
    camp_c_cable_nest: 'cable tangle',
    camp_c_chair_jumper: 'chair with a jumper',
    camp_c_chassis: 'server chassis',
    camp_c_drive_stool: 'stool holding a drive',
    camp_c_stickies: 'sticky notes',
    camp_d_can: 'drinks can',
    camp_d_noodles: 'noodle pot',
    camp_e_doughnuts: 'doughnut box',
    camp_g_photo_string: 'photo bunting',
    camp_i_bench_coat: 'bench with a coat',
    camp_i_copier: 'photocopier',
    camp_i_cover: 'framed magazine cover',       // camp_i_cover1..3
    camp_q_duck: 'rubber duck',
    camp_q_phone_rig: 'phone on a tripod',
    camp_q_print: 'framed print',
    camp_q_shelf_trophy: 'trophy shelf',
    camp_s_aed: 'defibrillator',
    camp_s_anatomy: 'anatomy model',
    camp_s_first_aid: 'first aid cabinet',       // a wall cabinet, not the bag 'first aid' means elsewhere
    camp_s_vest_rail: 'hi-vis vest rail',
    camp_t_bead_table: 'bead maze table',
    camp_t_blanket_stool: 'folded blankets',
    camp_t_cups: 'cup dispenser',
    camp_t_linen_parked: 'linen cart',
    camp_t_screen: 'privacy screen',
};

// lodge_gb_* keys: the tileset prefix is dropped, and where the bare word says little the name says what the sprite shows
// (checked against the art). Coat, robe, bench, cask, crate, umbrella and the tables keep their own word.
const DECOR_LODGE_GB = {
    bellpull: 'bell pull', cane: 'walking cane', dottle: 'pipe ash', font: 'water basin', longcase: 'longcase clock',
    mooring: 'mooring post', pedestal: 'pedestal cupboard', pot: 'lobster pot', rope: 'coiled rope',
    stand: 'umbrella stand', tidepost: 'tide marker post'
};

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

const isOwnerWord = w => Object.hasOwn(DECOR_ACRONYM, w.toLowerCase()) || Object.hasOwn(DECOR_PROPER, w.toLowerCase())
    || DECOR_OWNER_ROLE.has(w.toLowerCase());
const capital = w => w.charAt(0).toUpperCase() + w.slice(1);

// "logo_merrin_sallow" -> ["Merrin", "Sallow", "logo"]; null when the key does not end in an owner.
function ownerFirst(kept) {
    if (kept.length < 2 || !DECOR_OWNER_KIND.has(kept[0].toLowerCase())) return null;
    let start = kept.length;
    while (start > 1 && isOwnerWord(kept[start - 1])) {
        start--;
        if (start > 1 && Object.hasOwn(DECOR_HONORIFIC, kept[start - 1].toLowerCase())) start--;
    }
    if (start === kept.length) return null;
    const owner = [];
    for (let i = start; i < kept.length; i++) {
        if (Object.hasOwn(DECOR_HONORIFIC, kept[i].toLowerCase()) && i + 1 < kept.length) {
            owner.push(`${DECOR_HONORIFIC[kept[i].toLowerCase()]} ${capital(kept[i + 1])}'s`);   // "Mr Ahmed's"
            i++;
        } else owner.push(kept[i]);
    }
    return [...owner, ...kept.slice(1, start), kept[0]];
}

function decorWords(key) {
    if (typeof key !== 'string') return '';
    const base = String(key).replace(/\.aseprite$/i, '');
    const lodge = /^lodge_gb_(.+?)\d*$/i.exec(base);
    if (lodge && Object.hasOwn(DECOR_LODGE_GB, lodge[1].toLowerCase())) return DECOR_LODGE_GB[lodge[1].toLowerCase()];
    const whole = base.toLowerCase().replace(/\d+$/, '');
    if (Object.hasOwn(DECOR_KEY_OVERRIDE, whole)) return shownWords(DECOR_KEY_OVERRIDE[whole].split(' '));
    const all = base.replace(DECOR_SET_PREFIX, '').replace(/[_-]+/g, ' ').trim().split(/\s+/)
        .map((w, i) => stripDigits(w, i === 0)).filter(Boolean)
        .map(w => (Object.hasOwn(DECOR_WORD_SHOWN, w.toLowerCase()) ? DECOR_WORD_SHOWN[w.toLowerCase()] : w));
    let kept = all.filter((w, i) => i === 0 || !(w.length === 1 && /[a-z]/i.test(w) || DECOR_FACING_WORD.test(w)
        || DECOR_FILE_FRAGMENT.test(w)));
    if (!kept.length) return '';
    const joined = kept.join(' ').toLowerCase();
    if (Object.hasOwn(DECOR_NAME_OVERRIDE, joined)) return shownWords(DECOR_NAME_OVERRIDE[joined].split(' '));
    const owned = ownerFirst(kept);
    if (owned) return shownWords(owned);
    // Trailing states and describers move to the front, last word first ("chairs_stacked_slate" -> "Stacked slate
    // chairs", "pc_locked_isolated" -> "Locked isolated PC"). Each word moves at most once and the first word
    // always stays as the noun, so any key ends. A describer needs a third word to move: two words are handled below.
    // The rest ("rest") is then rotated and swapped on its own, so a state or size on a label or a box does not
    // stop the label rule or the second-position rule: sign_post_locked -> "Locked post sign",
    // box_open_large -> "Large open box".
    const front = [];
    let end = kept.length;
    if (kept[0].toLowerCase() !== 'room') {
        while (end > 1) {
            const w = kept[end - 1].toLowerCase();
            const isState = Object.hasOwn(DECOR_STATE, w);
            if (!isState && !(kept.length > 2 && DECOR_TRAILING_DESCRIBER.has(w))) break;
            front.unshift(isState ? DECOR_STATE[w] : DECOR_DESCRIBER[w]);
            end--;
        }
    }
    const rest = kept.slice(0, end);
    // "poster_ears" label order: the first word is the kind and goes last
    if (rest.length > 1 && DECOR_LABEL_KIND.has(rest[0].toLowerCase())) rest.push(rest.shift());
    const next = rest.length > 1 ? rest[1].toLowerCase() : '';
    if (!Object.hasOwn(DECOR_DESCRIBER, rest[0].toLowerCase()) && Object.hasOwn(DECOR_DESCRIBER, next)) {
        rest.splice(0, 2, DECOR_DESCRIBER[next], rest[0]);
    }
    kept = [...front, ...rest];
    // "exec" is the one describer spelled out wherever it stands ("exec_desk1" -> "Executive desk")
    return shownWords(kept.map(w => (w.toLowerCase() === 'exec' ? 'executive' : w)));
}

// Acronyms and proper names regain their capitals, a letter plus digits ("h2") is upper-cased; every other word is left as written.
function shownWords(list) {
    const isRoom = list[0].toLowerCase() === 'room';
    return list.map(w => {
        const lower = w.toLowerCase();
        if (!isRoom && Object.hasOwn(DECOR_ACRONYM, lower)) return DECOR_ACRONYM[lower];
        if (/^[a-z]\d+$/i.test(w)) return w.toUpperCase();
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
const MASS_WORD = /^(ash|shelving|switchgear|property|bunting|stationery|equipment|rubbish|litter|hardware|furniture|luggage|paperwork|cutlery|glassware|foliage|scissors|pliers|tongs|binoculars|spectacles|sunglasses|trousers|jeans)$/i;
const LABELLED_FIRST_WORD = /^(sign|poster|whiteboard|room|notice|banner|plaque|label)$/i;
function isPluralWord(w) {
    return /[a-z]{2}s$/i.test(w) && !/(ss|us|is)$/i.test(w) && !SINGULAR_S.test(w);
}

// "A"/"An" for one thing, "Some" for plurals and mass nouns ("Some pens.", "Some scissors.").
// The head noun is the last word ("coat hooks", "pegboard tools"). Authored text never goes
// through here, so a scenario that wants another article writes its own observation.
export function decorArticle(words) {
    const list = String(words).trim().split(/\s+/);
    const last = list[list.length - 1];
    // "sign accounts", "poster ears", "room hq servers": the first word is the one thing, the rest labels it
    if (list.length > 1 && LABELLED_FIRST_WORD.test(list[0])) return startsWithVowelSound(list[0]) ? 'An' : 'A';
    // The head noun is the last word: "flowers bed" is a bed ("A flowers bed."), "coat hooks" are hooks.
    if (MASS_WORD.test(last) || isPluralWord(last)) return 'Some';
    return startsWithVowelSound(list[0]) ? 'An' : 'A';
}

// "An ATS", "A UPS", "A SCADA": acronyms spoken as letters take the article of their first letter's name
// (H, HV, HSM, LED, ATS, RFID take "an"; UPS, USB take "a"); a letter plus digits does the same ("An H2 detector");
// a digit first word takes the article of the number as spoken ("A 3D printer", "An 8-bay rack").
const SPOKEN_AS_WORD = /^(SCADA|SIEM|SOC|NERC|OSINT|SAFETYNET|ENTROPY)$/;
function startsWithVowelSound(word) {
    if (/^\d/.test(word)) return /^(8|11|18)(?!\d)/.test(word) || /^8\d(?!\d)/.test(word);
    if (/^[A-Za-z]\d+$/.test(word) || /^[A-Z]$/.test(word)) return /^[AEFHILMNORSX]/i.test(word);
    if (/^[A-Z][A-Z\d]+s?$/.test(word) && !SPOKEN_AS_WORD.test(word)) return /^[AEFHILMNORSX]/.test(word);
    // spoken with a consonant sound: "a one-way mirror", "a uniform", "a user"
    if (/^(one|once|uni(?!n)|use|eu)/i.test(word)) return false;
    return /^([aeiou]|x-)/i.test(word);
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
