// scripts/validate_scenario.rb check_color_grade and check_prop_animations (slice E1).
// Run with: node test/js/validator-color-grade-prop-animations.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { readFileSync } from 'node:fs';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function run(fn, scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(${fn}(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const grade = (g) => run('check_color_grade', { rooms: {}, colorGrade: g });
const props = (p) => run('check_prop_animations', { rooms: {}, propAnimations: p });

test('colorGrade: absent or in range gives no warning, including the range ends', { skip }, () => {
    assert.deepEqual(run('check_color_grade', { rooms: {} }), []);
    assert.deepEqual(grade({ saturation: -0.4, contrast: 0.08 }), []);
    assert.deepEqual(grade({ saturation: -0.8, contrast: 0.3 }), []);
    assert.deepEqual(grade({ saturation: 0.3, contrast: -0.3 }), []);
    assert.deepEqual(grade({ saturation: -0.4 }), []);
    assert.deepEqual(grade({}), []);
});

test('colorGrade: only an unknown key warns; range and type errors are the schema\'s job (no duplicate warning)', { skip }, () => {
    assert.deepEqual(grade({ saturation: -0.9, contrast: 0.31 }), []);
    assert.deepEqual(grade({ saturation: '-0.4' }), []);
    assert.deepEqual(grade('dim'), []);
    assert.deepEqual(grade(null), []);
    const out = grade({ saturation: -0.4, brightness: 0.2 });
    assert.equal(out.length, 1); assert.match(out[0], /key "brightness" is unknown/);
    assert.ok(out.every(m => m.startsWith('⚠️ WARNING')), 'warnings, not errors');
});

test('propAnimations: known keys with false, no fps or fps 1 to 8 give no warning', { skip }, () => {
    assert.deepEqual(run('check_prop_animations', { rooms: {} }), []);
    assert.deepEqual(props({}), []);
    assert.deepEqual(props({ 'spooky-candles': { fps: 4 }, 'spooky-candles2': false, 'torch-eh_lodge_wall': {}, 'spooky-candles-eh_lodge_stand': { fps: 1 }, 'spooky-candles-eh_lodge_cluster': { fps: 8 } }), []);
});

test('propAnimations: unknown key and a value that is not false or an object warn; fps range is the schema\'s job', { skip }, () => {
    let out = props({ 'no-such-prop': { fps: 4 } });
    assert.equal(out.length, 1); assert.match(out[0], /key "no-such-prop" is not in PROP_ANIMATIONS/);
    assert.deepEqual(props({ 'spooky-candles': { fps: 9 }, 'spooky-candles2': { fps: 0 }, 'torch-eh_lodge_wall': { fps: 'fast' } }), []);
    out = props({ 'spooky-candles': true });
    assert.equal(out.length, 1, 'true is rejected like the schema does'); assert.match(out[0], /must be false or an object/);
    out = props({ 'spooky-candles': 'on' });
    assert.equal(out.length, 1); assert.match(out[0], /must be false or an object/);
    assert.deepEqual(props([]), []);
});

test('the schema still errors on what the validator no longer repeats (true, fps 9, saturation -0.9)', () => {
    const schema = JSON.parse(readFileSync(join(root, 'scripts/scenario-schema.json'), 'utf8')).properties;
    assert.deepEqual(schema.propAnimations.additionalProperties.oneOf[0].enum, [false]);
    assert.equal(schema.propAnimations.additionalProperties.oneOf[1].properties.fps.maximum, 8);
    assert.equal(schema.colorGrade.properties.saturation.minimum, -0.8);
    assert.equal(schema.colorGrade.additionalProperties, false);
    assert.match(schema.propAnimations.description, /PROP_ANIMATIONS catalogue/);
    assert.doesNotMatch(schema.propAnimations.description, /spooky-candles2/);
});

test('both checks run in the full validator pass', { skip }, () => {
    const out = spawnSync('grep', ['-c', "run.call('check_color_grade')\\|run.call('check_prop_animations')", join(root, 'scripts/validate_scenario.rb')], { encoding: 'utf8' });
    assert.equal(out.stdout.trim(), '2');
});
