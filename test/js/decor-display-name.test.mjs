// Undressed decor toast title: the asset key becomes a display name that agrees with
// describeDecor's observation text. Run with: node test/js/decor-display-name.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describeDecor, decorDisplayName, decorTypeKey, decorArticle } from '../../public/break_escape/js/utils/decor-names.js';

const here = dirname(fileURLToPath(import.meta.url));
const objects = join(here, '../../public/break_escape/assets/objects');

test('real asset keys become readable names', () => {
    const cases = {
        hospital_chair_north: 'Hospital chair',
        hospital_chair_south: 'Hospital chair',
        hospital_chair2: 'Hospital chair',
        lw_chair_e1: 'Chair',
        aes_office_chair1: 'Office chair',
        pnw_office_chair_m1: 'Office chair',
        drug_trolley1: 'Drug trolley',
        'club-chair': 'Club chair',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    for (const key of ['hospital_chair_north', 'hospital_chair_south', 'hospital_chair2', 'aes_office_chair1']) {
        assert.ok(existsSync(join(objects, `${key}.png`)), `${key} is a real asset`);
    }
});

test('no raw key shapes survive', () => {
    for (const key of ['hospital_chair_north', 'aes_tool_trolley1', 'lw_chair_n1']) {
        const name = decorDisplayName(key);
        assert.doesNotMatch(name, /_|\d/, name);
        assert.match(name, /^[A-Z]/);
    }
});

test('name and observation share vocabulary', () => {
    assert.equal(describeDecor('aes_tool_trolley1'), 'A tool trolley.');
    assert.equal(decorDisplayName('aes_tool_trolley1').toLowerCase(), 'tool trolley');
    assert.equal(describeDecor('drug_trolley1'), 'A drug trolley.');
});

test('unknown and odd keys fall back sensibly', () => {
    assert.equal(decorDisplayName('zzz_unknown_thing'), 'Zzz unknown thing');
    assert.equal(decorDisplayName('north'), 'North');
    assert.equal(decorDisplayName('plant7'), 'Plant');
    assert.equal(decorDisplayName(''), 'Object');
    assert.equal(decorDisplayName(undefined), 'Object');
    assert.equal(decorDisplayName(null), 'Object');
});

test('describeDecor keeps plain keys and an article that agrees', () => {
    assert.equal(describeDecor('hospital_chair_north'), 'A hospital chair.');
    assert.equal(describeDecor('hospital_chair2'), 'A hospital chair.');
    assert.equal(describeDecor('uni_armchair1'), 'An armchair.');
    assert.equal(describeDecor('plant-big_2'), 'A plant big.');
});

test('real keys: set codes, variant letters and facings drop from name and observation', () => {
    const cases = [
        ['hospital_chair_north', 'Hospital chair', 'A hospital chair.'],
        ['hospital_chair_south', 'Hospital chair', 'A hospital chair.'],
        ['aw_chair_north_charcoal1', 'Charcoal chair', 'A charcoal chair.'],
        ['aw_chair_w_slate1', 'Slate chair', 'A slate chair.'],
        ['lw_chair_e1', 'Chair', 'A chair.'],
        ['pnw_office_chair_m1', 'Office chair', 'An office chair.'],
        ['hq_locker_a1', 'Locker', 'A locker.'],
        ['aes_bank_a_sign1', 'Bank sign', 'A bank sign.'],
        ['m09_sign_series_r1', 'Series sign', 'A series sign.'],
        ['pnw_console1_p2', 'Console', 'A console.'],
        ['m10_cracker_rack1', 'Cracker rack', 'A cracker rack.'],
        ['se_sign_ops1', 'Ops sign', 'An ops sign.'],
        ['club_chair_w1', 'Club chair', 'A club chair.'],
    ];
    for (const [key, name, obs] of cases) {
        assert.ok(existsSync(join(objects, `${key}.png`)), `${key} is a real asset`);
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
});

test('lodge stays: it is a real word, not a set code', () => {
    assert.equal(decorDisplayName('lodge_cable1'), 'Lodge cable');
});

test('a key never empties out and real words are kept', () => {
    assert.equal(decorDisplayName('chair_w'), 'Chair');
    assert.equal(decorDisplayName('north'), 'North');
    assert.equal(decorDisplayName('plant-big_2'), 'Plant big');
});

test('rooms.js applies it to decor names only, leaving type and authored names', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/core/rooms.js'), 'utf8');
    assert.match(src, /import \{ decorDisplayName, decorTypeKey \} from '\.\.\/utils\/decor-names\.js'/);
    assert.match(src, /name: decorDisplayName\(imageName\),\s*type: 'table'/);
    assert.match(src, /name: decorDisplayName\(imageName\),\s*type: cleanName/);
    assert.doesNotMatch(src, /describeDecor/, 'undressed decor carries no default observation (card 20)');
    assert.match(src, /observations: ''/);
    assert.match(src, /const cleanName = decorTypeKey\(imageName\)/);
    assert.doesNotMatch(src, /decorDisplayName\(cleanName\)|describeDecor\(cleanName\)/, 'names must come from the full image key');
    assert.match(src, /name: scenarioObj\.name \|\| decorDisplayName\(textureKey\)/);
});

// What rooms.js does for an item: type from decorTypeKey (unchanged, one word), name and
// observation from the full image key.
function asRoomsJsDoes(imageName) {
    return { type: decorTypeKey(imageName), name: decorDisplayName(imageName), observations: describeDecor(imageName) };
}

test('dashed keys keep every word in the name while type stays the cut key', () => {
    const cases = [
        ['office-misc-lamp4', 'Lamp', 'office'],
        ['vitals-monitor3', 'Vitals monitor', 'vitals'],
        ['club-chair', 'Club chair', 'club'],
        ['plant-large11', 'Large plant', 'plant'],
        ['plant-large11-top-ani1', 'Large plant', 'plant'],
        ['chair-grey-1-rotate', 'Grey chair', 'chair'],
    ];
    for (const [key, name, type] of cases) {
        const got = asRoomsJsDoes(key);
        assert.equal(got.name, name, key);
        assert.equal(got.type, type, `${key} type`);
        assert.equal(got.observations, `${/^[aeiou]/i.test(name) ? 'An' : 'A'} ${name.toLowerCase()}.`, key);
    }
});

test('a letter plus digit first word keeps its digit (aes_h2_detector1)', () => {
    assert.equal(decorDisplayName('aes_h2_detector1'), 'H2 detector');
    assert.equal(describeDecor('aes_h2_detector1'), 'An H2 detector.');
    assert.equal(decorDisplayName('h2'), 'H2');
    assert.equal(decorDisplayName('pnw_console1_p2'), 'Console');
});

test('pc10_locked: digits strip from the inner word, locked stays', () => {
    assert.equal(decorDisplayName('pc10_locked'), 'Locked PC');
    assert.equal(describeDecor('pc10_locked'), 'A locked PC.');
});

test('se_ prefix does not eat words that merely start with se', () => {
    assert.equal(decorDisplayName('security_monitor1'), 'Security monitor');
    assert.equal(decorDisplayName('server_rack1'), 'Server rack');
    assert.equal(decorDisplayName('servers1'), 'Servers');
    assert.equal(decorDisplayName('se_sign_ops1'), 'Ops sign');
    assert.equal(decorDisplayName('seat1'), 'Seat');
});

test('plural keys pass through as written', () => {
    assert.equal(decorDisplayName('deed_boxes1'), 'Deed boxes');
    assert.equal(decorDisplayName('coat_hooks'), 'Coat hooks');
    assert.equal(describeDecor('servers1'), 'Some servers.');
});

test('rule 1: a leading office-misc- is a set prefix', () => {
    const cases = {
        'office-misc-fan2': 'Fan', 'office-misc-pencils6': 'Pencils', 'office-misc-lamp4': 'Lamp',
        'office-misc-cup3': 'Cup', 'office-misc-stapler': 'Stapler',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    // only a leading prefix: it is not stripped from the middle, and other "misc" keys keep it
    assert.equal(decorDisplayName('desk_office-misc-lamp'), 'Desk office misc lamp');
    assert.equal(decorDisplayName('misc-box1'), 'Misc box');
    // a drinkable cup gets its name from consumables.js, not from here
    assert.equal(asRoomsJsDoes('office-misc-cup3').type, 'office');
});

test('rule 2: file fragments after the first word drop, as whole tokens only', () => {
    assert.equal(decorDisplayName('chair-white-2-rotate6'), 'White chair');
    assert.equal(decorDisplayName('plant-large11-top-ani3'), 'Large plant');
    assert.equal(decorDisplayName('m09_shelves_flip1'), 'Shelves');
    assert.equal(decorDisplayName('planter-fig1-top-ani1'), 'Fig planter');
    // negatives: first word kept; real nouns that contain a fragment are not cut
    assert.equal(decorDisplayName('top_shelf1'), 'Top shelf');
    assert.equal(decorDisplayName('flip_chart1'), 'Flip chart');
    assert.equal(decorDisplayName('rotate'), 'Rotate');
    assert.equal(decorDisplayName('laptop1'), 'Laptop');
    assert.equal(decorDisplayName('desktop_pc1'), 'Desktop PC');
    assert.equal(decorDisplayName('animal_statue1'), 'Animal statue');
    assert.equal(decorDisplayName('topiary1'), 'Topiary');
});

test('rule 3: a colour or size word moves before a noun-first key', () => {
    const cases = {
        'chair-white-1': ['White chair', 'A white chair.'],
        aw_chair_charcoal: ['Charcoal chair', 'A charcoal chair.'],
        'plant-large6': ['Large plant', 'A large plant.'],
        'chair-exec-rotate6': ['Executive chair', 'An executive chair.'],
        m09_box_open1: ['Open box', 'An open box.'],
        'chair-gray-1': ['Grey chair', 'A grey chair.'],
        'briefcase-red-1': ['Red briefcase', 'A red briefcase.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
    // negatives: first word already a describer, or not in the list (a trailing colour or size now moves too)
    // low and high are readings, not describers: thermometer_low sits beside thermometer_high
    assert.equal(decorDisplayName('thermometer_low'), 'Low-reading thermometer');
    assert.equal(decorDisplayName('thermometer_high'), 'High-reading thermometer');
    assert.equal(decorDisplayName('m09_mesh_low1'), 'Low mesh');
    // plural nouns get the same name; the article is fixed in describeDecor (below)
    assert.equal(decorDisplayName('aes_lockers_grey1'), 'Grey lockers');
    assert.equal(decorDisplayName('white_board1'), 'White board');
    assert.equal(decorDisplayName('open_box1'), 'Open box');
    assert.equal(decorDisplayName('grey_red_chair'), 'Grey red chair');
    assert.equal(decorDisplayName('chair_big1'), 'Chair big');
    assert.equal(decorDisplayName('chair_pink'), 'Pink chair');
    assert.equal(decorDisplayName('desk_chair_white'), 'White desk chair');
    assert.equal(decorDisplayName('exec_desk1'), 'Executive desk');
    assert.equal(decorDisplayName('whiteboard1'), 'Whiteboard');
    assert.equal(decorDisplayName('greyhound1'), 'Greyhound');
});

test('follow-up: sheet and displacement drop after the first word', () => {
    assert.equal(decorDisplayName('door_sheet_32'), 'Door');
    assert.equal(decorDisplayName('door_side_sheet_32'), 'Door');
    assert.equal(decorDisplayName('chair-white-1-sheet'), 'White chair');
    assert.equal(decorDisplayName('plant-large-displacement'), 'Large plant');
    assert.equal(decorDisplayName('sheet_music1'), 'Sheet music');
    assert.equal(decorDisplayName('displacement'), 'Displacement');
});

test('an empty key keeps a sane observation and name', () => {
    assert.equal(describeDecor('office-misc-'), 'An object.');
    assert.equal(decorDisplayName('office-misc-'), 'Object');
    assert.equal(describeDecor(''), 'An object.');
    assert.equal(decorDisplayName('office_misc_lamp2'), 'Lamp');
});

test('follow-up: a .aseprite extension and its stuck digits go', () => {
    assert.equal(decorDisplayName('chair-white-1.aseprite'), 'White chair');
    assert.equal(decorDisplayName('briefcase1.aseprite'), 'Briefcase');
    assert.equal(decorDisplayName('aseprite_tool1'), 'Aseprite tool');
});

test('follow-up: smallplant and hdd are spelled out', () => {
    assert.equal(decorDisplayName('office-misc-smallplant3'), 'Small plant');
    assert.equal(describeDecor('office-misc-smallplant3'), 'A small plant.');
    assert.equal(decorDisplayName('office-misc-hdd4'), 'Hard drive');
    assert.equal(describeDecor('office-misc-hdd'), 'A hard drive.');
    assert.equal(decorDisplayName('hddx1'), 'Hddx');
    assert.equal(decorDisplayName('plant_smallplant'), 'Plant small plant');
});

// Every image key a room map can place (tileset images), the way cmp.mjs lists keys.
function mapImageKeys() {
    const dir = join(here, '../../public/break_escape/assets/rooms');
    const keys = new Set();
    const walk = (o) => {
        if (!o || typeof o !== 'object') return;
        for (const [k, v] of Object.entries(o)) {
            if (k === 'image' && typeof v === 'string') keys.add(v.split('/').pop().replace(/\.png$/, ''));
            else walk(v);
        }
    };
    for (const f of readdirSync(dir).filter(f => f.endsWith('.json'))) {
        walk(JSON.parse(readFileSync(join(dir, f), 'utf8')).tilesets || []);
    }
    return [...keys];
}

// Compound words that keep a hyphen. Anything else with a hyphen in a name is a raw key separator that slipped through.
const HYPHEN_ALLOWLIST = new Set(['x-ray', 'check-in', 'hi-vis', 'post-it', 'half-stocked', 'one-way', 'switched-off',
    'switched-on', 'high-reading', 'low-reading', 'two-person', 'ransomware-hit', 'tucked-away']);

// First letter sound of every acronym or letter-digit word an observation can start with: true = "an", false = "a".
// A key whose first word is not listed here fails the sweep, so a new acronym has to be added with its sound.
const ARTICLE_BY_FIRST_WORD = {
    H2: true, HV: true, HSM: true, LED: true, ATS: true, RFID: true, AED: true, AP: true, ATM: true, ESD: true, HQ: true,
    HR: true, ID: true, IT: true, IV: true, LCD: true, NCSC: true, OSINT: true, PPE: false, SIS: true, SOC: false,
    UPS: false, USB: false, BMS: false, CCTV: false, CEO: false, DVR: false, KVM: false, PC: false, PCS: false, ENTROPY: true,
    POS: false, QR: false, SCADA: false, SIEM: false, TV: false, VM: false, VPN: false, BLE: false, BP: false,
    CNC: false, EHR: true, NERC: false, AC: true, SAFETYNET: false,
};

test('sweep: every map image key and object png gives a clean name and observation', () => {
    const keys = allDecorKeys();
    assert.ok(keys.length > 900, `found ${keys.length} keys`);
    for (const key of keys) {
        const { name, observations } = asRoomsJsDoes(key);
        assert.ok(name.length > 0, `${key} empty`);
        // a hyphen is allowed only inside a listed compound word; underscores and spaced hyphens never
        assert.doesNotMatch(name, /_|\s-|-\s|^-|-$/, `${key} -> ${name}`);
        for (const w of `${name} ${observations}`.split(/\s+/).filter(w => w.includes('-'))) {
            assert.ok(HYPHEN_ALLOWLIST.has(w.toLowerCase().replace(/[.,']s?$/, '')), `${key} -> hyphen in "${w}"`);
        }
        assert.doesNotMatch(`${name} ${observations}`, /[()]/, `${key} -> parentheses in "${name}" / "${observations}"`);
        assert.doesNotMatch(name, /\d$/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\./, `${key} -> ${name}`);
        assert.doesNotMatch(name.split(' ').slice(1).join(' '), /\b(rotate|ani|sheet|displacement|misc)\b/i, `${key} -> ${name}`);
        assert.ok(name.split(' ')[0].length > 1 || /^[A-Z]\d+$/.test(name.split(' ')[0]), `${key} -> ${name} one-letter first word`);
        assert.doesNotMatch(observations, /_|^-|-\.$|\s-|-\s/, `${key} -> ${observations}`);
        // article: acronyms and letter-digit words by letter sound (table), digit words by the number, the rest by vowel
        const m = /^(A|An) (\S+)/.exec(observations);
        if (m) {
            const first = m[2].replace(/[.,]$/, '');
            if (/^[A-Z][A-Z\d]+s?$/.test(first) || /^[A-Z]\d+$/.test(first)) {
                assert.ok(Object.hasOwn(ARTICLE_BY_FIRST_WORD, first), `${key} -> "${first}" needs a letter-sound entry in ARTICLE_BY_FIRST_WORD`);
                assert.equal(m[1] === 'An', ARTICLE_BY_FIRST_WORD[first], `${key} -> ${observations}`);
            } else if (/^\d/.test(first)) {
                assert.equal(m[1] === 'An', /^(8|11|18)(?!\d)|^8\d(?!\d)/.test(first), `${key} -> ${observations}`);
            } else if (/^(one|once|uni|use|eu)/i.test(first)) {
                assert.equal(m[1], 'A', `${key} -> ${observations}`);
            } else {
                assert.equal(m[1] === 'An', /^([aeiou]|x-)/i.test(first), `${key} -> ${observations}`);
            }
        }
    }
});

// Follow-up 2: trailing describers, spelled-out variants and plural/mass articles.
const REAL_KEYS_WITH_TRAILING_DESCRIBER = [
    ['aes_cabinet_dark1', 'Dark cabinet'],
    ['aw_chairs_stacked_slate1', 'Stacked slate chairs'],
    ['beanbag_orange1', 'Orange beanbag'],
    ['beanbag_teal1', 'Teal beanbag'],
    ['bedside_cabinet_slim1', 'Slim bedside cabinet'],
    ['briefcase-orange-1', 'Orange briefcase'],
    ['briefcase-purple-1', 'Purple briefcase'],
    ['briefcase-yellow-1', 'Yellow briefcase'],
    ['cafe_table_round1', 'Round cafe table'],
    ['chair-darkgray-1-rotate3', 'Dark grey chair'],
    ['chair-darkgreen-2', 'Dark green chair'],
    ['chair-waiting-left-1', 'Waiting room chair'],
    ['chair-waiting-right-1', 'Waiting room chair'],
    ['door_side_sheet_32', 'Door'],
    ['exec_chair_back1', 'Executive chair'],
    ['exec_chair_black1', 'Black executive chair'],
    ['exec_desk_drawer1', 'Executive desk drawer'],
    ['exec_laptop1', 'Executive laptop'],
    ['hce_exec_sign1', 'Executive sign'],
    ['fingerprint-brush-red', 'Red fingerprint brush'],
    ['icon_deviceA', 'Device'],
    ['icon_deviceB', 'Device'],
    ['m09_crate_alpha1', 'Crate'],
    ['m09_crate_beta1', 'Crate'],
    ['m10_field_screen_dark1', 'Dark field screen'],
    ['m10_gate_hut_dark1', 'Dark gate hut'],
    ['m10_gate_post_dark1', 'Dark gate post'],
    ['m10_readout_side1', 'Readout'],
    ['pin-cracker-large', 'Large pin cracker'],
    ['pnw_genplate_one1', 'Genplate'],
    ['pnw_genplate_two1', 'Genplate'],
    ['pnw_genplate_three1', 'Genplate'],
    ['smalldesk1', 'Small desk'],
    ['torch-left', 'Torch'],
    ['torch-right', 'Torch'],
    // not changed: names and floor keys keep their words (states now move to the front: see the state test)
    ['room_qdc_open', 'Room qdc open'],
    ['room_se_charcoal', 'Room se charcoal'],
    ['m09_mesh_low1', 'Low mesh'],
    ['usb_storage_swivel_taken1', 'Empty USB slot'],
    ['fire_door_propped1', 'Propped fire door'],
    ['bed_mr_ahmed', "Mr Ahmed's bed"],
];

test('follow-up 2: trailing describers move to the front, variants drop', () => {
    for (const [key, want] of REAL_KEYS_WITH_TRAILING_DESCRIBER) assert.equal(decorDisplayName(key), want, key);
});

test('follow-up 2: article is "Some" for plurals and mass nouns, a/an for one thing', () => {
    const cases = [
        ['office-misc-pens', 'Some pens.'],
        ['office-misc-headphones', 'Some headphones.'],
        ['servers', 'Some servers.'],
        ['aes_lockers_grey1', 'Some grey lockers.'],
        ['lodge_gb_coat_hooks1', 'Some coat hooks.'],
        ['pegboard_tools1', 'Some pegboard tools.'],
        ['chairs_stacked1', 'Some stacked chairs.'],
        ['m09_shelves_half1', 'Some half-stocked shelves.'],
        ['notes', 'Some notes.'],
        ['uni_bunting1', 'Some bunting.'],
        ['scissors', 'Some scissors.'],
        ['glasses1', 'Some glasses.'],
        ['papers2', 'Some papers.'],
        // one thing: singular -s words, abbreviations, and a labelled first word
        ['glass', 'A glass.'],
        ['water_glass1', 'A water glass.'],
        ['ups_cabinet1', 'A UPS cabinet.'],
        ['pcs_cabinet1', 'A PCS cabinet.'],
        ['lw_sign_accounts1', 'An accounts sign.'],
        ['hq_poster_ears1', 'An ear poster.'],
        ['hq_intel_chair_n1', 'A task chair.'],
        ['hq_ops_feed1', 'Some camera feeds.'],
        ['hq_evidence_pinboard1', 'A photo and note pinboard.'],
        ['room_hq_servers', 'A room hq servers.'],
        ['hospital_chair_north', 'A hospital chair.'],
        ['office-misc-mug', 'A mug.'],
    ];
    for (const [key, want] of cases) assert.equal(describeDecor(key), want, key);
});

test('follow-up 2: the pickup toast puts no article before the name, so plurals read as they are', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/systems/inventory.js'), 'utf8');
    assert.match(src, /message: `Picked up \$\{name\}`/);
    assert.equal(decorDisplayName('scissors'), 'Scissors');
});

// Every decor name the game can show: tileset image keys of every room map plus every
// png in assets/objects (the same set the sweep above uses, widened).
function allDecorKeys() {
    const keys = new Set(mapImageKeys());
    for (const f of readdirSync(objects)) if (f.endsWith('.png')) keys.add(f.replace(/\.png$/, ''));
    return [...keys];
}

test('follow-up 2: every asset key gives a non-empty clean name with no describer left at the end', () => {
    const keys = allDecorKeys();
    assert.ok(keys.length > 900, `found ${keys.length} keys`);
    const trailing = /^(stacked|taped|empty|mahogany|steel|white|black|grey|gray|red|blue|green|brown|charcoal|slate|cream|orange|teal|purple|yellow|pink|dark|darkgray|darkgreen|large|small|tall|slim|round|left|right|side|one|two|three|alpha|beta)$/i;
    for (const key of keys) {
        const name = decorDisplayName(key);
        assert.ok(name.length > 0, `${key} empty`);
        assert.doesNotMatch(name, /[\d_]$/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\s{2,}/, `${key} -> ${name}`);
        assert.equal(name, name.trim(), `${key} -> ${name}`);
        const words = name.split(' ');
        if (words.length > 1 && !/^room /i.test(name)) {
            assert.doesNotMatch(words[words.length - 1], trailing, `${key} -> ${name}`);
        }
        assert.match(describeDecor(key), /^((A|An|Some) |((Mr|Mrs|Ms|Dr) [^ ]+|Beatrix|Conor|Dev|Joan|Luis)'s )[^ ].*\.$/, key);
    }
});

// Follow-up 3: the leftovers from follow-up 2 and an acronym/proper-name pass.
test('follow-up 3: the six reported names', () => {
    const cases = {
        aw_chairs_stacked_slate1: 'Stacked slate chairs',
        chairs_stacked1: 'Stacked chairs',
        exec_desk_mahogany1: 'Mahogany executive desk',
        'chair-waiting-left-1': 'Waiting room chair',
        'chair-waiting-right-1': 'Waiting room chair',
        m09_shelves_half1: 'Half-stocked shelves',
        lodge_gb_coat_hooks1: 'Coat hooks',
        lodge_gb_robe_hooks1: 'Robe hooks',
        lodge_pew1: 'Lodge pew',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    assert.equal(describeDecor('m09_shelves_half1'), 'Some half-stocked shelves.');
    assert.equal(describeDecor('lodge_gb_coat_hooks1'), 'Some coat hooks.');
});

test('follow-up 3: acronyms keep their capitals as whole words only', () => {
    const cases = {
        pc_locked: 'Locked PC', 'cctv-camera': 'CCTV camera', usb_bowl1: 'USB bowl', tv: 'TV', it_notice1: 'IT notice',
        crypto_atm1: 'Crypto ATM', ups_cabinet1: 'UPS cabinet', ppe_rack1: 'PPE rack', 'keycard-ceo': 'CEO keycard',
        rogue_ap_pot: 'Rogue AP pot', pcs_cabinet1: 'PCS cabinet', hq_id_badge1: 'ID badge', desk_ceo1: 'CEO desk',
        // whole words only: these contain acronym letters but are ordinary words
        desktop1: 'Desktop', laptop1: 'Laptop', tvstand1: 'Tvstand', capacity1: 'Capacity', pcb1: 'Pcb',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    assert.equal(describeDecor('ups_cabinet1'), 'A UPS cabinet.');
    assert.equal(describeDecor('ats_cover1'), 'An ATS cover.');
    assert.equal(describeDecor('pc_off1'), 'A switched-off PC.');
    assert.equal(describeDecor('hv_sign1'), 'An HV sign.');
    assert.equal(describeDecor('scada_sign1'), 'A SCADA sign.');
    // floor keys keep their set codes as they were
    assert.equal(decorDisplayName('room_hq_archives'), 'Room hq archives');
});

test('follow-up 3: other names fixed by the same rules', () => {
    const cases = {
        'bed-empty-rotate1': 'Empty bed', box_taped1: 'Taped box', filing_cabinet_steel1: 'Steel filing cabinet',
        qdc_filing_steel1: 'Steel filing cabinet', m10_steel_bench1: 'Steel bench', bed_mr_ahmed: "Mr Ahmed's bed",
        bed_mrs_kowalski: "Mrs Kowalski's bed", logo_merrin_sallow: 'Merrin Sallow logo', keycard_security: 'Security keycard',
        'plant-flat-pot1': 'Potted plant', printer_3d: '3D printer', doctors_bag1: "Doctor's bag", checkin_kiosk1: 'Check-in kiosk',
        hivis_hook1: 'Hi-vis hook', xray1: 'X-ray', sanitizer_stand1: 'Sanitiser stand', shutter_ctrl1: 'Shutter control',
        elec_cabinet1: 'Electrical cabinet', banner_soc1: 'SOC banner', notes_postit1: 'Post-it note',
        room_aw_quayholt: 'Room aw quayholt',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    assert.equal(describeDecor('bed_mr_ahmed'), "Mr Ahmed's bed.");
    assert.equal(describeDecor('aw_brightwell_range1'), 'A Brightwell range.');
    assert.equal(describeDecor('bed-empty-rotate1'), 'An empty bed.');
});

// Follow-up 2 review R1 (fu2-1206): loop safety, "Logo sign", trailing states, minors and the lodge set.
const DESCRIBER_WORDS = ['white', 'black', 'grey', 'gray', 'red', 'blue', 'green', 'brown', 'charcoal', 'slate', 'cream',
    'large', 'small', 'tall', 'orange', 'teal', 'purple', 'yellow', 'pink', 'dark', 'darkgray', 'darkgrey', 'darkgreen',
    'slim', 'round', 'stacked', 'taped', 'empty', 'mahogany', 'steel', 'exec', 'open'];
const STATE_WORDS = ['locked', 'off', 'on', 'closed', 'running', 'armed', 'aborted', 'tucked', 'planted', 'taken',
    'isolated', 'ransomware', 'flat', 'propped', 'named'];

test('R1 M1: any key made of describers and states terminates with a non-empty name', () => {
    const pool = [...DESCRIBER_WORDS.slice(0, 12), 'steel', 'stacked', 'empty', 'locked', 'flat', 'exec', 'open'];
    let n = 0;
    const check = (key) => {
        const name = decorDisplayName(key);
        assert.ok(name.length > 0, `${key} empty`);
        assert.ok(describeDecor(key).length > 3, `${key} empty observation`);
        n++;
    };
    // every ordered pick of up to four words (with repeats) from a pool drawn from both lists
    const walk = (words, depth) => {
        if (words.length) check(words.join('_'));
        if (depth === 4) return;
        for (const w of pool) walk([...words, w], depth + 1);
    };
    walk([], 0);
    // each describer and each state alone, doubled, and in every order of three
    for (const w of [...DESCRIBER_WORDS, ...STATE_WORDS]) { check(w); check(`${w}_${w}`); check(`${w}-${w}-${w}`); }
    for (const a of DESCRIBER_WORDS) for (const b of STATE_WORDS) { check(`${a}_${b}`); check(`${b}_${a}`); check(`${a}_${b}_${a}`); }
    for (const key of ['red_blue_green', 'white_white_white', 'stacked_empty_steel', 'steel_taped_empty', '', '_', '-', '__a__',
        '123', 'a', 'a_b', 'mr', 'bed_mr_', 'bed_mr_ahmed_smith', 'logo_logo_ceo', 'desk_ceo_ceo', 'poster_poster', 'locked_off_on',
        'room', 'room_white_black', 'lodge_gb_', 'lodge_gb_pot', 'office-misc-', 'x'.repeat(500), 'a_'.repeat(200)]) check(key);
    assert.ok(n > 20000, `fuzzed ${n} keys`);
    // moved words each appear once, and the first word is still there as the noun
    assert.equal(decorDisplayName('red_blue_green'), 'Blue green red');
    assert.equal(decorDisplayName('steel_taped_empty'), 'Taped empty steel');
});

test('R1 M2: "Logo sign" stays, owner logos still rotate', () => {
    for (const key of ['aes_logo_sign1', 'hce_logo_sign1', 'hq_logo_sign1', 'lw_logo_sign1', 'm09_logo_sign1', 'pnw_logo_sign1',
        'qdc_logo_sign1', 'se_logo_sign1']) {
        assert.equal(decorDisplayName(key), 'Logo sign', key);
        assert.equal(describeDecor(key), 'A logo sign.', key);
    }
    assert.equal(decorDisplayName('hq_logo_small1'), 'Small logo');
    assert.equal(decorDisplayName('qdc_logo_small1'), 'Small logo');
    assert.equal(decorDisplayName('aw_logo_brightwell1'), 'Brightwell logo');
    assert.equal(decorDisplayName('aw_logo_merrin_sallow1'), 'Merrin Sallow logo');
});

test('R1 owner-first rule: one rule for kind + acronym or proper name', () => {
    const cases = {
        'keycard-ceo': ['CEO keycard', 'A CEO keycard.'], 'desk-ceo1': ['CEO desk', 'A CEO desk.'],
        uni_banner_soc1: ['SOC banner', 'A SOC banner.'], phone_friendface: ['Friendface phone', 'A Friendface phone.'],
        pnw_console_pos1: ['POS console', 'A POS console.'], bed_ms_chen: ["Ms Chen's bed", "Ms Chen's bed."],
        bed_mr_ahmed: ["Mr Ahmed's bed", "Mr Ahmed's bed."], bed_mrs_kowalski: ["Mrs Kowalski's bed", "Mrs Kowalski's bed."],
        keycard_mr_ahmed: ["Mr Ahmed's keycard", "Mr Ahmed's keycard."],
        aw_poster_report_brightwell1: ['Brightwell report poster', 'A Brightwell report poster.'],
        aw_poster_report_merrin_sallow1: ['Merrin Sallow report poster', 'A Merrin Sallow report poster.'],
        'keycard-security': ['Security keycard', 'A security keycard.'], 'keycard-maintenance': ['Maintenance keycard', 'A maintenance keycard.'],
        // no owner at the end: the first word stays first
        logo_sign: ['Logo sign', 'A logo sign.'], desk_drawer: ['Desk drawer', 'A desk drawer.'], bed_mr: ['Bed mr', 'A bed mr.'],
        console_table: ['Console table', 'A console table.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
});

test('R1 M3: trailing states move to the front as adjectives', () => {
    const cases = {
        pc1_locked: ['Locked PC', 'A locked PC.'], pc12_locked: ['Locked PC', 'A locked PC.'],
        aw_pc_off1: ['Switched-off PC', 'A switched-off PC.'], pc1_locked_isolated: ['Isolated locked PC', 'An isolated locked PC.'],
        pc_desktop_locked: ['Locked desktop PC', 'A locked desktop PC.'], pc_ransomware: ['Ransomware-hit PC', 'A ransomware-hit PC.'],
        checkin_kiosk_locked1: ['Locked check-in kiosk', 'A locked check-in kiosk.'],
        checkin_kiosk_ransomware: ['Ransomware-hit check-in kiosk', 'A ransomware-hit check-in kiosk.'],
        kvm_cart_ransomware: ['Ransomware-hit KVM cart', 'A ransomware-hit KVM cart.'],
        filing_cabinet_locked1: ['Locked filing cabinet', 'A locked filing cabinet.'],
        pnw_countdown_armed1: ['Armed countdown', 'An armed countdown.'], pnw_countdown_aborted1: ['Aborted countdown', 'An aborted countdown.'],
        pnw_countdown_running1: ['Running countdown', 'A running countdown.'], pnw_video_wall_running1: ['Running video wall', 'A running video wall.'],
        hq_evidence_wall_closed1: ['Closed evidence wall', 'A closed evidence wall.'], hq_evidence_wall_named1: ['Evidence wall, suspect named', 'An evidence wall, suspect named.'],
        keylogger_flat: ['Keylogger', 'A keylogger.'], usb_badusb_flat: ['BadUSB stick', 'A BadUSB stick.'],
        power_socket_off1: ['Switched-off power socket', 'A switched-off power socket.'],
        power_socket_drop_off1: ['Power socket, light off', 'A power socket, light off.'],
        lw_fire_door_propped1: ['Propped fire door', 'A propped fire door.'],
        // placement words, read as a noun phrase
        rogue_ap_planted: ['Planted rogue AP', 'A planted rogue AP.'], rogue_ap_tucked: ['Tucked-away rogue AP', 'A tucked-away rogue AP.'],
        notes_tucked1: ['Tucked-away notes', 'Some tucked-away notes.'], usb_storage_swivel_taken: ['Empty USB slot', 'An empty USB slot.'],
        network_dropbox_planted_cabinet: ['Network dropbox in cabinet', 'A network dropbox in cabinet.'],
        exec_chair_back1: ['Executive chair', 'An executive chair.'],
        // not plain states: spelled by hand
        pc1_break: ['PC on break', 'A PC on break.'], pc1_locked_note: ['Locked PC with note', 'A locked PC with note.'],
        thermometer_high: ['High-reading thermometer', 'A high-reading thermometer.'], thermometer_low: ['Low-reading thermometer', 'A low-reading thermometer.'],
        hq_recording1: ['Recording sign', 'A recording sign.'], hq_recording_on1: ['Lit recording sign', 'A lit recording sign.'],
        hq_disposition1: ['Disposition board', 'A disposition board.'], hq_disposition_awaiting1: ['Disposition board, awaiting', 'A disposition board, awaiting.'],
        hq_disposition_handover1: ['Disposition board, handover', 'A disposition board, handover.'],
        hq_disposition_retained1: ['Disposition board, retained', 'A disposition board, retained.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
    // a state first in the key is a noun position, not a state: the first word always stays
    assert.equal(decorDisplayName('locked'), 'Locked');
    assert.equal(decorDisplayName('room_qdc_open'), 'Room qdc open');
});

test('R1 minors: acronyms, articles, posters, notes, brands', () => {
    const cases = {
        'osint-workstation': ['OSINT workstation', 'An OSINT workstation.'], rfid_cloner: ['RFID cloner', 'An RFID cloner.'],
        aes_h2_detector1: ['H2 detector', 'An H2 detector.'], hq_one_way_mirror1: ['One-way mirror', 'A one-way mirror.'],
        'vm-launcher-kali': ['Kali VM launcher', 'A Kali VM launcher.'], hq_poster_ears1: ['Ear poster', 'An ear poster.'],
        hq_poster_postit1: ['Post-it poster', 'A post-it poster.'], qdc_poster_ready1: ['Ready poster', 'A ready poster.'],
        qdc_poster_team1: ['Team poster', 'A team poster.'], notes_legalpad1: ['Legal pad notes', 'Some legal pad notes.'],
        notes_plantlog1: ['Plant log', 'A plant log.'], notes_postit1: ['Post-it note', 'A post-it note.'],
        notes_notebook1: ['Notebook', 'A notebook.'], notes_ledger1: ['Ledger notes', 'Some ledger notes.'],
        notes_clip1: ['Clipboard notes', 'Some clipboard notes.'], notes1: ['Notes', 'Some notes.'],
        printer_3d: ['3D printer', 'A 3D printer.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
});

test('article rule: letter-sound table for acronyms, letter-digit and digit words', () => {
    // [first word, expected article]
    const cases = [['H', 'An'], ['HV', 'An'], ['HSM', 'An'], ['LED', 'An'], ['ATS', 'An'], ['RFID', 'An'], ['UPS', 'A'], ['USB', 'A'],
        ['H2', 'An'], ['A3', 'An'], ['B2', 'A'], ['U2', 'A'], ['3D', 'A'], ['8', 'An'], ['8-bay', 'An'], ['11', 'An'], ['18', 'An'],
        ['7', 'A'], ['80', 'An'], ['100', 'A'], ['SOC', 'A'], ['SCADA', 'A'], ['OSINT', 'An'], ['one-way', 'A'], ['uniform', 'A'],
        ['user', 'A'], ['umbrella', 'An'], ['unit', 'A'], ['apple', 'An'], ['PCS', 'A'], ['WiFi', 'A']];
    for (const [first, want] of cases) assert.equal(decorArticle(`${first} thing`), want, first);
    assert.equal(decorArticle('scissors'), 'Some');
});

test('R1 lodge_gb_*: prefix dropped, unclear words say what the sprite shows', () => {
    const cases = {
        lodge_gb_bellpull1: 'Bell pull', lodge_gb_cane1: 'Walking cane', lodge_gb_dottle1: 'Pipe ash', lodge_gb_font1: 'Water basin',
        lodge_gb_longcase1: 'Longcase clock', lodge_gb_mooring1: 'Mooring post', lodge_gb_pedestal1: 'Pedestal cupboard',
        lodge_gb_pot1: 'Lobster pot', lodge_gb_rope1: 'Coiled rope', lodge_gb_stand1: 'Umbrella stand', lodge_gb_tidepost1: 'Tide marker post',
        lodge_gb_coat_hooks1: 'Coat hooks', lodge_gb_robe_hooks1: 'Robe hooks', lodge_gb_coat1: 'Coat', lodge_gb_robe1: 'Robe',
        lodge_gb_bench1: 'Bench', lodge_gb_cask1: 'Cask', lodge_gb_crate1: 'Crate', lodge_gb_umbrella1: 'Umbrella',
        lodge_gb_pew_row1: 'Pew row', lodge_gb_sea_door1: 'Sea door',
    };
    for (const [key, want] of Object.entries(cases)) {
        assert.ok(existsSync(join(objects, `${key}.png`)), `${key} is a real asset`);
        assert.equal(decorDisplayName(key), want, key);
    }
    assert.equal(describeDecor('lodge_gb_pot1'), 'A lobster pot.');
    assert.equal(describeDecor('lodge_gb_dottle1'), 'Some pipe ash.');
    // plain lodge_ keys keep "Lodge" as part of the name
    assert.equal(decorDisplayName('lodge_pew1'), 'Lodge pew');
    // every lodge_gb_ asset gives a name with no "gb" and no bare unclear word
    for (const f of readdirSync(objects).filter(f => f.startsWith('lodge_gb_'))) {
        const name = decorDisplayName(f.replace(/\.png$/, ''));
        assert.doesNotMatch(name, /\bgb\b/i, f);
        assert.doesNotMatch(name, /^(Stand|Pot|Font|Dottle|Tidepost|Rope|Cane|Mooring|Pedestal|Longcase|Bellpull)$/, f);
    }
});

test('ambiguous acronyms: the short entries that are also words, and the real keys they apply to', () => {
    const ambiguous = new Set(['ups', 'pos', 'soc', 'ac', 'ap', 'id', 'it', 'hr', 'sis', 'iv', 'bp', 'ble']);
    const hits = allDecorKeys().filter(k => !/^room_/.test(k) && k.split(/[_-]/).some(w => ambiguous.has(w.replace(/\d+$/, '').toLowerCase())))
        .sort();
    // A new key using one of these as a plain word ("pick_ups", "pos_marker") appears here as a test change and is checked by eye.
    assert.deepEqual(hits, ['aes_ups1', 'ble_scanner', 'bp_monitor1', 'id_badge', 'it_workbench1', 'it_workbench2',
        'iv-stand-rotate1', 'iv-stand-rotate2', 'iv-stand-rotate3', 'iv-stand-rotate4', 'iv-stand-rotate5', 'iv-stand-rotate6',
        'iv-stand-rotate7', 'iv-stand-rotate8', 'iv_stand1', 'lw_guest_ap', 'lw_staff_ap', 'pnw_console_pos1', 'qdc_it_notice1',
        'qdc_it_sign1', 'rogue_ap', 'rogue_ap_planted', 'rogue_ap_pot', 'rogue_ap_tucked', 'sis_config_panel', 'uni_banner_soc1',
        'ups_cabinet1'].sort());
});

test('R2 open items: x-ray article, label-first signs, mass nouns, overrides, proper names', () => {
    assert.equal(describeDecor('hq_xray1'), 'An X-ray.');
    assert.equal(decorDisplayName('lw_sign_staff_only1'), 'Staff only sign');
    assert.equal(decorDisplayName('hce_whiteboard_maths1'), 'Maths whiteboard');
    assert.equal(decorDisplayName('lw_sign_post1'), 'Post room sign');
    assert.equal(describeDecor('aes_switchgear1'), 'Some switchgear.');
    assert.equal(describeDecor('lodge_lost_property1'), 'Some lost property.');
    assert.equal(describeDecor('m10_console_controls1'), 'Some console controls.');
    assert.equal(decorDisplayName('aw_notice_qr_parking1'), 'QR parking notice');
    assert.equal(decorDisplayName('qdc_two_person_sign1'), 'Two-person sign');
    assert.equal(decorDisplayName('pi_cluster1'), 'Pi cluster');
    assert.equal(describeDecor('safetynet_logo'), 'A SAFETYNET logo.');
});

test('R2 B: no parentheses, plain placement words', () => {
    assert.equal(decorDisplayName('rogue_ap_tucked'), 'Tucked-away rogue AP');
    assert.equal(decorDisplayName('network_dropbox_planted_cabinet'), 'Network dropbox in cabinet');
    assert.equal(decorDisplayName('usb_storage_swivel_taken'), 'Empty USB slot');
    assert.equal(decorDisplayName('rogue_ap_planted'), 'Planted rogue AP');
    assert.equal(decorDisplayName('pc1_ransomware'), 'Ransomware-hit PC');
});

test('m01 reception: sign and kiosk names', () => {
    assert.equal(decorDisplayName('m01_vdm_sign1'), 'Company sign');
    assert.equal(describeDecor('m01_vdm_sign1'), 'A company sign.');
    assert.equal(decorDisplayName('m01_signin_stand1'), 'Visitor screen');
    assert.equal(describeDecor('m01_signin_stand1'), 'A visitor screen.');
    assert.equal(decorDisplayName('signin_log1'), 'Sign-in log');
});

test('m01 open-plan office: poster names', () => {
    assert.equal(decorDisplayName('m01_heart_poster1'), 'Company poster');
    assert.equal(describeDecor('m01_play_poster1'), 'A video poster.');
});

test('m01 conference room: prop names', () => {
    assert.equal(decorDisplayName('m01_conf_table1'), 'Meeting table');
    assert.equal(decorDisplayName('m01_conf_side_table1'), 'Refreshments');
    assert.equal(describeDecor('m01_conf_screen1'), 'A pitch screen.');
    assert.equal(decorDisplayName('m01_conf_whiteboard1'), 'Storyboard');
    assert.equal(decorDisplayName('m01_conf_clock1'), 'Wall clock');
});

// Follow-up 2 review R2: rule order, article head, state words that are also words, hostile keys.
test('R2 M1 and minors: names the review asked for', () => {
    const cases = {
        lw_sign_post1: ['Post room sign', 'A post room sign.'], m10_sign_post1: ['Guard post sign', 'A guard post sign.'],
        aes_pcs_cabinet1: ['PCS cabinet', 'A PCS cabinet.'], keylogger_flat: ['Keylogger', 'A keylogger.'],
        usb_badusb_flat: ['BadUSB stick', 'A BadUSB stick.'], 'plant-flat-pot1': ['Potted plant', 'A potted plant.'],
        pc_desktop: ['Desktop PC', 'A desktop PC.'], pc_desktop_locked: ['Locked desktop PC', 'A locked desktop PC.'],
        pc1_locked_isolated: ['Isolated locked PC', 'An isolated locked PC.'],
        lodge_lost_property1: ['Lost property', 'Some lost property.'],
        hq_xray1: ['X-ray', 'An X-ray.'], xray_lightbox1: ['X-ray lightbox', 'An X-ray lightbox.'],
        hq_enigma1: ['Enigma machine', 'An Enigma machine.'], bluetooth_scanner: ['Bluetooth scanner', 'A Bluetooth scanner.'],
        entropy_command_unit1: ['ENTROPY command unit', 'An ENTROPY command unit.'],
        hce_phd_frame1: ['Framed PhD', 'A framed PhD.'], hce_whitepaper_frame1: ['Framed white paper', 'A framed white paper.'],
        victoria_portrait1: ['Portrait of Victoria', 'A portrait of Victoria.'],
        lodge_gb_porter_desk1: ["Porter's desk", "A porter's desk."], qdc_kid_drawing1: ["Child's drawing", "A child's drawing."],
        gloves_box1: ['Glove box', 'A glove box.'], m10_field_screen_curve1: ['Curved field screen', 'A curved field screen.'],
        qdc_lab_rules1: ['Lab rules notice', 'A lab rules notice.'],
        lw_evac_plan1: ['Evacuation plan', 'An evacuation plan.'], pnw_evac_board1: ['Evacuation board', 'An evacuation board.'],
        icon_deviceA: ['Device', 'A device.'], notes_tucked1: ['Tucked-away notes', 'Some tucked-away notes.'],
        pc_ransomware: ['Ransomware-hit PC', 'A ransomware-hit PC.'], kvm_cart_ransomware: ['Ransomware-hit KVM cart', 'A ransomware-hit KVM cart.'],
        hq_evidence_wall_named1: ['Evidence wall, suspect named', 'An evidence wall, suspect named.'],
        hq_disposition_awaiting1: ['Disposition board, awaiting', 'A disposition board, awaiting.'],
        notice_board1: ['Notice board', 'A notice board.'], aw_notice_qr_parking1: ['QR parking notice', 'A QR parking notice.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
});

test('R2: a state or size on a label or a box does not stop the label and second-position rules', () => {
    assert.equal(decorDisplayName('sign_post_locked'), 'Locked post sign');
    assert.equal(describeDecor('sign_post_locked'), 'A locked post sign.');
    assert.equal(decorDisplayName('poster_ears_large'), 'Large ears poster');
    assert.equal(decorDisplayName('box_open_large'), 'Large open box');
    assert.equal(describeDecor('box_open_large'), 'A large open box.');
    assert.equal(decorDisplayName('sign_accounts'), 'Accounts sign');
    assert.equal(decorDisplayName('pc_locked'), 'Locked PC');
});

test('R2: the article follows the last word, with no "-ed" or "half" special case', () => {
    assert.equal(describeDecor('bed'), 'A bed.');
    assert.equal(describeDecor('camp_bed1'), 'A camp bed.');
    assert.equal(describeDecor('flowers_bed'), 'A flowers bed.');
    assert.equal(describeDecor('notes_shed'), 'A notes shed.');
    assert.equal(describeDecor('m09_shelves_half1'), 'Some half-stocked shelves.');
    assert.equal(describeDecor('chairs_stacked_slate'), 'Some stacked slate chairs.');
    assert.equal(decorArticle('flowers bed'), 'A');
    assert.equal(decorArticle('Mr Ahmed\'s bed'), 'A');
});

test('R2: state words that are also ordinary words, and the real keys they apply to', () => {
    // on, off, running, taken and named are states only at the end of a key; flat is a dropped variant word.
    // A new key using one of these as a plain word ("walk_on", "hands_off") appears here as a test change.
    const words = new Set(['on', 'off', 'flat', 'named', 'taken', 'running']);
    const hits = allDecorKeys().filter(k => !/^room_/.test(k) && k.split(/[_-]/).slice(1)
        .some(w => words.has(w.replace(/\d+$/, '').toLowerCase()))).sort();
    assert.deepEqual(hits, ['alarm_panel2_off', 'aw_pc_off1', 'eh03h_chart_flat', 'hq_evidence_wall_named1', 'hq_recording_on1', 'keylogger_flat',
        'plant-flat-pot1', 'plant-flat-pot2', 'plant-flat-pot3', 'plant-flat-pot4', 'plant-flat-pot5', 'plant-flat-pot6',
        'plant-flat-pot7', 'pnw_countdown_running1', 'pnw_video_wall_running1', 'power_socket_drop_off1', 'power_socket_off1',
        'power_socket_off2', 'usb_badusb_flat', 'usb_storage_swivel_taken'].sort());
    assert.equal(decorDisplayName('aw_pc_off1'), 'Switched-off PC');
    assert.equal(decorDisplayName('alarm_panel2_off'), 'Switched-off alarm panel');
    assert.equal(decorDisplayName('pnw_countdown_running1'), 'Running countdown');
    assert.equal(decorDisplayName('usb_storage_swivel_taken'), 'Empty USB slot');
    assert.equal(decorDisplayName('keylogger_flat'), 'Keylogger');
});

test('R2: prototype-name keys never throw or lose a word', () => {
    for (const w of ['constructor', 'toString', '__proto__', 'hasOwnProperty', 'valueOf', 'prototype', 'isPrototypeOf']) {
        for (const key of [w, `sign_${w}`, `${w}_locked`, `${w}_sign`, `lodge_gb_${w}`, `owner_${w}`, `${w}_large_open`, `${w}1`]) {
            const name = decorDisplayName(key), obs = describeDecor(key);
            assert.ok(name.length > 0 && obs.length > 0, key);
            assert.equal(typeof name, 'string');
        }
        assert.match(decorDisplayName(`sign_${w}`).toLowerCase().replace(/[^a-z]/g, ''), new RegExp(w.toLowerCase().replace(/[^a-z]/g, '').slice(0, 5)), w);
    }
    assert.equal(decorDisplayName('constructor'), 'Constructor');
    assert.equal(decorDisplayName('sign_constructor'), 'Constructor sign');
    assert.equal(describeDecor('constructor'), 'A constructor.');
});

test('R2: non-string input gives the generic, never "A null."', () => {
    for (const v of [null, undefined, 0, 42, {}, [], NaN, true, Symbol('x')]) {
        assert.equal(describeDecor(v), 'An object.');
        assert.equal(decorDisplayName(v), 'Object');
    }
    assert.equal(describeDecor(''), 'An object.');
});

test('m08 hq art: seat, feed and pinboard names', () => {
    assert.equal(decorDisplayName('hq_intel_chair_n1'), 'Task chair');
    assert.equal(decorDisplayName('hq_ops_feed1'), 'Camera feeds');
    assert.equal(decorDisplayName('hq_evidence_pinboard1'), 'Photo and note pinboard');
    assert.equal(decorDisplayName('hq_ops_clocks1'), 'World clocks');
});

test('m08 extra props: duty chair, map rack and chart table names', () => {
    assert.equal(decorDisplayName('chair-duty-rotate1'), 'Duty chair');
    assert.equal(decorDisplayName('m08_map_rack1'), 'Map rack');
    assert.equal(decorDisplayName('m08_chart_table1'), 'Chart table');
});

test('R2: adversarial keys return a non-empty string quickly', () => {
    const keys = [
        Array(50).fill('locked').join('_'), Array(50).fill('large').join('_'), Array(50).fill('pc').join('_'),
        ['logo', ...Array(50).fill('ceo')].join('_'), ['sign', ...Array(50).fill('open')].join('_'),
        '123456', '____', '_a__b_', '--', '-_-', '1_2_3', 'ünïcödé_dësk', '日本語_机', '😀_sign', 'sign_😀',
        'x'.repeat(100000), Array(20000).fill('ab').join('_'), 'lodge_gb_' + '1'.repeat(20000), 'a'.repeat(50000) + '_locked',
    ];
    const t0 = Date.now();
    for (const key of keys) {
        const name = decorDisplayName(key), obs = describeDecor(key);
        assert.ok(typeof name === 'string' && name.length > 0, key.slice(0, 20));
        assert.ok(typeof obs === 'string' && obs.length > 0, key.slice(0, 20));
    }
    assert.ok(Date.now() - t0 < 2000, `took ${Date.now() - t0} ms`);
});

test('campaign art sets: camp_<letter>_ is dropped and unclear words are renamed', () => {
    const cases = {
        camp_s_mug_a: ['Mug', 'A mug.'],
        camp_s_certificate2: ['Certificate', 'A certificate.'],
        camp_t_linen_skip: ['Linen skip', 'A linen skip.'],
        camp_s_first_aid: ['First aid cabinet', 'A first aid cabinet.'],
        camp_i_cover3: ['Framed magazine cover', 'A framed magazine cover.'],
        camp_c_stickies: ['Sticky notes', 'Some sticky notes.'],
        camp_c_drive_stool: ['Stool holding a drive', 'A stool holding a drive.'],
        camp_t_blanket_stool: ['Folded blankets', 'Some folded blankets.'],
    };
    for (const [key, [name, text]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), text, key);
    }
});

test('campaign art sets: no placed m01/m02 prop is named "Camp ..."', () => {
    const rooms = join(here, '../../public/break_escape/assets/rooms');
    let seen = 0;
    for (const file of readdirSync(rooms).filter(f => /^room_m0[12]_.*_art\.json$/.test(f))) {
        for (const set of JSON.parse(readFileSync(join(rooms, file))).tilesets) {
            for (const tile of set.tiles || []) {
                const key = /\/(camp_[a-z]_[^/]+)\.png$/.exec(tile.image || '')?.[1];
                if (!key) continue;
                seen++;
                assert.doesNotMatch(decorDisplayName(key), /^camp\b/i, key);
            }
        }
    }
    assert.ok(seen > 40, `checked ${seen}`);
});

test('eh03 ship rooms: no set code in any placed prop name, owners and phrases read as English', () => {
    const placed = [...mapImageKeys()].filter(k => /^eh03/.test(k));
    assert.ok(placed.length > 150, `found ${placed.length} eh03 keys`);
    for (const key of placed) {
        assert.doesNotMatch(`${decorDisplayName(key)} ${describeDecor(key)}`, /\beh|\d|_|\b(an|bn|bs)\.|boxbig|boxsmall|floorbooks/i, key);
    }
    const cases = {
        eh03_helm: ["Ship's wheel", "A ship's wheel."], eh03f_joan_bunk: ["Joan's bunk", "Joan's bunk."],
        eh03f_luis_boots: ["Luis's boots", "Luis's boots."], eh03e_mess_potatoes: ['Bowl of potatoes', 'A bowl of potatoes.'],
        eh03g_netted: ['Netted cargo', 'Some netted cargo.'], eh03e_mess_bench_an: ['Bench', 'A bench.'],
    };
    for (const [key, [name, obs]] of Object.entries(cases)) {
        assert.equal(decorDisplayName(key), name, key);
        assert.equal(describeDecor(key), obs, key);
    }
});

test("R'lyeh room props read as plain names, with no set codes", () => {
    for (const k of ['eh04_basin_faces', 'eh04a_camptable', 'eh04b_bench_glass', 'eh04d_mess_counter2', 'eh04h_walllamp']) {
        assert.doesNotMatch(decorDisplayName(k), /eh\d|camptable|walllamp|counter2/i, k);
    }
});

test('lodge props read as plain names, with no set prefix', () => {
    assert.equal(decorDisplayName('eh_lodge_cask'), 'Cask');
    assert.equal(decorDisplayName('lodge_uc_bucket1'), 'Bucket');
    assert.equal(decorDisplayName('eh_lodge_dartboard_old'), 'Old dartboard');
});
