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
    assert.equal(decorDisplayName('pc10_locked'), 'Pc locked');
    assert.equal(describeDecor('pc10_locked'), 'A pc locked.');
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
    assert.equal(describeDecor('servers1'), 'A servers.');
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
    assert.equal(decorDisplayName('planter-fig1-top-ani1'), 'Planter fig');
    // negatives: first word kept; real nouns that contain a fragment are not cut
    assert.equal(decorDisplayName('top_shelf1'), 'Top shelf');
    assert.equal(decorDisplayName('flip_chart1'), 'Flip chart');
    assert.equal(decorDisplayName('rotate'), 'Rotate');
    assert.equal(decorDisplayName('laptop1'), 'Laptop');
    assert.equal(decorDisplayName('desktop_pc1'), 'Desktop pc');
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
    // negatives: first word already a describer, or the describer is not second, or not in the list
    // low is not a describer: thermometer_low sits beside thermometer_high
    assert.equal(decorDisplayName('thermometer_low'), 'Thermometer low');
    assert.equal(decorDisplayName('thermometer_high'), 'Thermometer high');
    assert.equal(decorDisplayName('m09_mesh_low1'), 'Mesh low');
    // plural nouns get the same name; the article is not fixed here
    assert.equal(decorDisplayName('aes_lockers_grey1'), 'Grey lockers');
    assert.equal(decorDisplayName('white_board1'), 'White board');
    assert.equal(decorDisplayName('open_box1'), 'Open box');
    assert.equal(decorDisplayName('grey_red_chair'), 'Grey red chair');
    assert.equal(decorDisplayName('chair_big1'), 'Chair big');
    assert.equal(decorDisplayName('chair_pink'), 'Chair pink');
    assert.equal(decorDisplayName('desk_chair_white'), 'Desk chair white');
    assert.equal(decorDisplayName('exec_desk1'), 'Exec desk');
    assert.equal(decorDisplayName('whiteboard1'), 'Whiteboard');
    assert.equal(decorDisplayName('greyhound1'), 'Greyhound');
});

test('follow-up: sheet and displacement drop after the first word', () => {
    assert.equal(decorDisplayName('door_sheet_32'), 'Door');
    assert.equal(decorDisplayName('door_side_sheet_32'), 'Door side');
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
        assert.doesNotMatch(name, /[_-]/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\d$/, `${key} -> ${name}`);
        assert.doesNotMatch(name, /\./, `${key} -> ${name}`);
        assert.doesNotMatch(name.split(' ').slice(1).join(' '), /\b(rotate|ani|sheet|displacement|misc)\b/i, `${key} -> ${name}`);
        assert.ok(name.split(' ')[0].length > 1, `${key} -> ${name} one-letter first word`);
        assert.doesNotMatch(observations, /[_-]/, `${key} -> ${observations}`);
        assert.doesNotMatch(observations, /^A [aeiou]|^An [^aeiou]/i, `${key} -> ${observations}`);
    }
});
