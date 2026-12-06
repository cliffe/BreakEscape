// Undressed decor toast title: the asset key becomes a display name that agrees with
// describeDecor's observation text. Run with: node test/js/decor-display-name.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describeDecor, decorDisplayName, decorTypeKey } from '../../public/break_escape/js/utils/decor-names.js';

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
        ['m09_sign_series_r1', 'Sign series', 'A sign series.'],
        ['pnw_console1_p2', 'Console', 'A console.'],
        ['m10_cracker_rack1', 'Cracker rack', 'A cracker rack.'],
        ['se_sign_ops1', 'Sign ops', 'A sign ops.'],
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
    assert.match(src, /import \{ describeDecor, decorDisplayName, decorTypeKey \} from '\.\.\/utils\/decor-names\.js'/);
    assert.match(src, /name: decorDisplayName\(imageName\),\s*type: 'table'/);
    assert.match(src, /name: decorDisplayName\(imageName\),\s*type: cleanName/);
    assert.match(src, /observations: describeDecor\(imageName\)/);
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
    assert.equal(describeDecor('aes_h2_detector1'), 'A h2 detector.');
    assert.equal(decorDisplayName('h2'), 'H2');
    assert.equal(decorDisplayName('pnw_console1_p2'), 'Console');
});

test('pc10_locked: digits strip from the inner word, locked stays', () => {
    assert.equal(decorDisplayName('pc10_locked'), 'PC locked');
    assert.equal(describeDecor('pc10_locked'), 'A PC locked.');
});

test('se_ prefix does not eat words that merely start with se', () => {
    assert.equal(decorDisplayName('security_monitor1'), 'Security monitor');
    assert.equal(decorDisplayName('server_rack1'), 'Server rack');
    assert.equal(decorDisplayName('servers1'), 'Servers');
    assert.equal(decorDisplayName('se_sign_ops1'), 'Sign ops');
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
    // low is not a describer: thermometer_low sits beside thermometer_high
    assert.equal(decorDisplayName('thermometer_low'), 'Thermometer low');
    assert.equal(decorDisplayName('thermometer_high'), 'Thermometer high');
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

test('sweep: every map image key gives a clean name and observation', () => {
    const keys = mapImageKeys();
    assert.ok(keys.length > 500, `found ${keys.length} keys`);
    for (const key of keys) {
        const { name, observations } = asRoomsJsDoes(key);
        assert.ok(name.length > 0, `${key} empty`);
        // compound words keep their hyphen (X-ray, check-in, half-stocked); a raw key separator does not
        assert.doesNotMatch(name, /_|^-|-$|\s-|-\s/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\d$/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\./, `${key} -> ${name}`);
        assert.doesNotMatch(name.split(' ').slice(1).join(' '), /\b(rotate|ani|sheet|displacement|misc)\b/i, `${key} -> ${name}`);
        assert.ok(name.split(' ')[0].length > 1, `${key} -> ${name} one-letter first word`);
        assert.doesNotMatch(observations, /_|^-|-\.$|\s-|-\s/, `${key} -> ${observations}`);
        // acronyms spoken as letters (An SIS, An HV) follow the letter's sound, so skip all-capital first words
        if (!/^(A|An) [A-Z]{2,}\b/.test(observations)) assert.doesNotMatch(observations, /^A [aeiou]|^An [^aeiou]/i, `${key} -> ${observations}`);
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
    ['exec_chair_back1', 'Executive chair back'],
    ['exec_chair_black1', 'Black executive chair'],
    ['exec_desk_drawer1', 'Executive desk drawer'],
    ['exec_laptop1', 'Executive laptop'],
    ['hce_exec_sign1', 'Executive sign'],
    ['fingerprint-brush-red', 'Red fingerprint brush'],
    ['icon_deviceA', 'Icon device'],
    ['icon_deviceB', 'Icon device'],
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
    // not changed: states, names and floor keys keep their words
    ['room_qdc_open', 'Room qdc open'],
    ['room_se_charcoal', 'Room se charcoal'],
    ['m09_mesh_low1', 'Low mesh'],
    ['usb_storage_swivel_taken1', 'USB storage swivel taken'],
    ['fire_door_propped1', 'Fire door propped'],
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
        ['pcs_cabinet1', 'A PCs cabinet.'],
        ['lw_sign_accounts1', 'A sign accounts.'],
        ['hq_poster_ears1', 'A poster ears.'],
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
        assert.match(describeDecor(key), /^((A|An|Some) |(Mr|Mrs|Ms|Dr) [^ ]+'s )[^ ].*\.$/, key);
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
        pc_locked: 'PC locked', 'cctv-camera': 'CCTV camera', usb_bowl1: 'USB bowl', tv: 'TV', it_notice1: 'IT notice',
        crypto_atm1: 'Crypto ATM', ups_cabinet1: 'UPS cabinet', ppe_rack1: 'PPE rack', 'keycard-ceo': 'CEO keycard',
        rogue_ap_pot: 'Rogue AP pot', pcs_cabinet1: 'PCs cabinet', hq_id_badge1: 'ID badge', desk_ceo1: 'CEO desk',
        // whole words only: these contain acronym letters but are ordinary words
        desktop1: 'Desktop', laptop1: 'Laptop', tvstand1: 'Tvstand', capacity1: 'Capacity', pcb1: 'Pcb',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    assert.equal(describeDecor('ups_cabinet1'), 'A UPS cabinet.');
    assert.equal(describeDecor('ats_cover1'), 'An ATS cover.');
    assert.equal(describeDecor('pc_off1'), 'A PC off.');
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
        elec_cabinet1: 'Electrical cabinet', banner_soc1: 'SOC banner', notes_postit1: 'Notes post-it',
        room_aw_quayholt: 'Room aw quayholt',
    };
    for (const [key, want] of Object.entries(cases)) assert.equal(decorDisplayName(key), want, key);
    assert.equal(describeDecor('bed_mr_ahmed'), "Mr Ahmed's bed.");
    assert.equal(describeDecor('aw_brightwell_range1'), 'A Brightwell range.');
    assert.equal(describeDecor('bed-empty-rotate1'), 'An empty bed.');
});
