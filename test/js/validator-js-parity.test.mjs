// Parity between scripts/validate_scenario.rb (which reads the engine files by text) and the engine itself.
// A reformat that stops a regex matching must fail here, not pass silently.
// Run with: node test/js/validator-js-parity.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function ruby(expr) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}\nputs JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('sloped_door_style_ids equals the catalogue styles whose side.kind is sloped (and is not empty)', { skip }, async () => {
    const { DOOR_STYLES } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/door-styles.js')).href);
    const expected = Object.entries(DOOR_STYLES).filter(([, v]) => v.side && v.side.kind === 'sloped').map(([k]) => k).sort();
    assert.ok(expected.length >= 2, 'the catalogue has sloped styles: ' + expected);
    assert.deepEqual(ruby('sloped_door_style_ids').sort(), expected);
});

test('known_door_style_ids equals the catalogue keys', { skip }, async () => {
    const { DOOR_STYLES } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/door-styles.js')).href);
    assert.deepEqual(ruby('known_door_style_ids').sort(), Object.keys(DOOR_STYLES).sort());
});

test('color_grade_ranges equals color-grade.js and the schema; every pattern matched', { skip }, async () => {
    const cg = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/color-grade.js')).href);
    const got = ruby('color_grade_ranges');
    assert.deepEqual(Object.keys(got).sort(), ['contrast', 'saturation'], 'both range patterns matched');
    assert.deepEqual(got.saturation, cg.SATURATION_RANGE);
    assert.deepEqual(got.contrast, cg.CONTRAST_RANGE);
    const grade = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8')).properties.colorGrade.properties;
    assert.deepEqual([grade.saturation.minimum, grade.saturation.maximum], cg.SATURATION_RANGE);
    assert.deepEqual([grade.contrast.minimum, grade.contrast.maximum], cg.CONTRAST_RANGE);
});

test('known_atmosphere_keys equals the engine ATMOSPHERE_KEYS ids (and is not empty)', { skip }, async () => {
    const { ATMOSPHERE_KEYS } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/atmosphere/keys.js')).href);
    const got = ruby('known_atmosphere_keys');
    assert.ok(got.length >= 8, got.join(','));
    assert.deepEqual([...got].sort(), ATMOSPHERE_KEYS.map(k => k.id).sort());
});

test('the schema roomGrade ranges equal SATURATION_RANGE and CONTRAST_RANGE in color-grade.js', async () => {
    const cg = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/color-grade.js')).href);
    const grade = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8')).definitions.atmosphere.properties.roomGrade.oneOf.find(o => o.type === 'object').properties;
    assert.deepEqual([grade.saturation.minimum, grade.saturation.maximum], cg.SATURATION_RANGE);
    assert.deepEqual([grade.contrast.minimum, grade.contrast.maximum], cg.CONTRAST_RANGE);
});

test('known_prop_animation_keys equals the PROP_ANIMATIONS catalogue keys (and is not empty)', { skip }, async () => {
    const { PROP_ANIMATIONS } = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/prop-animations.js')).href);
    const got = ruby('known_prop_animation_keys').sort();
    assert.ok(got.length >= 5, got.join(','));
    assert.deepEqual(got, Object.keys(PROP_ANIMATIONS).sort());
});
