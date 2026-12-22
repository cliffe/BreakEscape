// scripts/validate_wall_tops.rb check_wall_tops: material, built list, keys and tint warnings.
// Run with: node test/js/validator-wall-tops.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';
const { isBuilt, MATERIALS } = await import('../../public/break_escape/js/systems/wall-top-patterns.js');

function run(expr, input) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      data = JSON.parse(STDIN.read)
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(input ?? {}), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const issues = (scenario) => run('check_wall_tops(data)', scenario);
const has = (list, re) => assert.ok(list.some(s => re.test(s)), `expected ${re} in:\n${list.join('\n')}`);

test('the built list the validator reads matches isBuilt in the engine', { skip }, () => {
    const built = run('wall_top_built_materials');
    assert.deepEqual(built.sort(), MATERIALS.filter(isBuilt).sort());
});

test('built materials, string and object, with a good tint are clean', { skip }, () => {
    assert.deepEqual(issues({ wallTop: 'oak', rooms: { a: { wallTop: { material: 'stone', tint: '#8a9a96' } }, b: { wallTop: 'plank' }, c: {} } }), []);
});

test('an unbuilt material warns that stone is drawn; an unknown one warns too', { skip }, () => {
    has(issues({ rooms: { a: { wallTop: 'iron' } } }), /"iron" on room a is not drawn yet.*stone/);
    has(issues({ wallTop: 'velvet' }), /"velvet" on the scenario is not one of.*stone/);
});

test('extra keys, a missing material, a bad tint and a non-string value warn', { skip }, () => {
    has(issues({ wallTop: { material: 'oak', evil: { nested: 1 } } }), /keys evil; only material and tint/);
    has(issues({ rooms: { a: { wallTop: { tint: '#ffffff' } } } }), /room a has no material string/);
    has(issues({ rooms: { a: { wallTop: { material: 'oak', tint: 'red' } } } }), /tint "red" on room a is not #rrggbb/);
    has(issues({ wallTop: 7 }), /not a material name/);
});

test('validate_scenario.rb on the demo scenario: no wallTop warning, no error', { skip }, () => {
    const r = rubySync([join(root, 'scripts/validate_scenario.rb'), join(root, 'scenarios/test_wall_tops/scenario.json.erb'), '--skip-ink', '--no-graph'],
        { encoding: 'utf8', cwd: root, env: { ...process.env, LANG: 'C.UTF-8' } });
    const out = r.stdout + r.stderr;
    assert.match(out, /Result: 0 errors/);
    assert.ok(!out.split('\n').some(l => /WARNING/.test(l) && /wallTop/.test(l)), out);
});
