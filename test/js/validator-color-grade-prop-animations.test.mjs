// scripts/validate_scenario.rb check_color_grade and check_prop_animations (slice E1).
// Run with: node test/js/validator-color-grade-prop-animations.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = spawnSync('ruby', ['--version']).status !== 0 && 'ruby not found';

function run(fn, scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(${fn}(JSON.parse(STDIN.read)))`;
    const r = spawnSync('ruby', ['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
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

test('colorGrade: out of range, unknown key, wrong type and non-object each warn once', { skip }, () => {
    let out = grade({ saturation: -0.9, contrast: 0.31 });
    assert.equal(out.length, 2, out.join('|'));
    assert.match(out[0], /colorGrade\.saturation -0\.9 is outside -0\.8 to 0\.3; the engine clamps it/);
    assert.match(out[1], /colorGrade\.contrast 0\.31 is outside -0\.3 to 0\.3/);
    out = grade({ saturation: -0.4, brightness: 0.2 });
    assert.equal(out.length, 1); assert.match(out[0], /key "brightness" is unknown/);
    out = grade({ saturation: '-0.4' });
    assert.equal(out.length, 1); assert.match(out[0], /must be a number/);
    out = grade('dim');
    assert.equal(out.length, 1); assert.match(out[0], /must be an object/);
    assert.ok([...grade({ saturation: 5 }), ...grade(null)].every(m => m.startsWith('⚠️ WARNING')), 'warnings, not errors');
});

test('propAnimations: known keys with false, true, no fps or fps 1 to 8 give no warning', { skip }, () => {
    assert.deepEqual(run('check_prop_animations', { rooms: {} }), []);
    assert.deepEqual(props({}), []);
    assert.deepEqual(props({ 'spooky-candles': { fps: 4 }, 'spooky-candles2': false, 'torch-eh_lodge_wall': {}, 'spooky-candles-eh_lodge_stand': { fps: 1 }, 'spooky-candles-eh_lodge_cluster': { fps: 8 } }), []);
    assert.deepEqual(props({ 'spooky-candles': true }), []);
});

test('propAnimations: unknown key, fps out of range, bad fps type and bad value each warn', { skip }, () => {
    let out = props({ 'no-such-prop': { fps: 4 } });
    assert.equal(out.length, 1); assert.match(out[0], /key "no-such-prop" is not in PROP_ANIMATIONS/);
    out = props({ 'spooky-candles': { fps: 9 }, 'spooky-candles2': { fps: 0 } });
    assert.equal(out.length, 2, out.join('|')); assert.match(out[0], /spooky-candles\.fps 9 is outside 1 to 8/);
    out = props({ 'spooky-candles': { fps: 'fast' } });
    assert.equal(out.length, 1); assert.match(out[0], /fps must be a number/);
    out = props({ 'spooky-candles': 'on' });
    assert.equal(out.length, 1); assert.match(out[0], /must be false or an object/);
    out = props([]);
    assert.equal(out.length, 1); assert.match(out[0], /must be an object/);
});

test('both checks run in the full validator pass', { skip }, () => {
    const out = spawnSync('grep', ['-c', "run.call('check_color_grade')\\|run.call('check_prop_animations')", join(root, 'scripts/validate_scenario.rb')], { encoding: 'utf8' });
    assert.equal(out.stdout.trim(), '2');
});
