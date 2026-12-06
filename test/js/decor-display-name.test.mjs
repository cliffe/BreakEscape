// Undressed decor toast title: the asset key becomes a display name that agrees with
// describeDecor's observation text. Run with: node test/js/decor-display-name.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { describeDecor, decorDisplayName } from '../../public/break_escape/js/utils/decor-names.js';

const here = dirname(fileURLToPath(import.meta.url));
const objects = join(here, '../../public/break_escape/assets/objects');

test('real asset keys become readable names', () => {
    const cases = {
        hospital_chair_north: 'Hospital chair',
        hospital_chair_south: 'Hospital chair',
        hospital_chair2: 'Hospital chair',
        lw_chair_e1: 'Lw chair',
        aes_office_chair1: 'Office chair',
        pnw_office_chair_m1: 'Office chair m',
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

test('describeDecor is unchanged', () => {
    assert.equal(describeDecor('hospital_chair_north'), 'A hospital chair north.');
    assert.equal(describeDecor('hospital_chair2'), 'A hospital chair.');
    assert.equal(describeDecor('uni_armchair1'), 'An armchair.');
    assert.equal(describeDecor('plant-big_2'), 'A plant big.');
});

test('rooms.js applies it to decor names only, leaving type and authored names', () => {
    const src = readFileSync(join(here, '../../public/break_escape/js/core/rooms.js'), 'utf8');
    assert.match(src, /import \{ describeDecor, decorDisplayName \} from '\.\.\/utils\/decor-names\.js'/);
    assert.match(src, /name: decorDisplayName\(cleanName\),\s*type: 'table'/);
    assert.match(src, /name: decorDisplayName\(cleanName\),\s*type: cleanName/);
    assert.match(src, /name: scenarioObj\.name \|\| decorDisplayName\(textureKey\)/);
});
