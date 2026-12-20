// scripts/validate_scenario.rb check_door_styles: warns on a doorStyle id that is not in the catalogue
// (read from systems/door-styles.js, so it cannot drift), and still warns on a bad tint.
// Run with: node test/js/door-style-validator.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { DOOR_STYLES } from '../../public/break_escape/js/systems/door-styles.js';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function run(expr, scenario = {}) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      sc = JSON.parse(STDIN.read)
      puts JSON.generate(${expr})`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}

test('known_door_style_ids matches the JS catalogue', { skip }, () => {
    const ids = run('known_door_style_ids');
    assert.deepEqual([...ids].sort(), Object.keys(DOOR_STYLES).sort());
});

test('an unknown doorStyle id warns on the scenario, a room and a doors[] entry; known ids and tints do not', { skip }, () => {
    const sc = {
        doorStyle: 'lodgee',
        rooms: {
            a: { doorStyle: { style: 'nope', tint: '#112233' }, doors: [{ connectedRoom: 'b', direction: 'north', doorStyle: 'typo' }] },
            b: { doorStyle: { style: 'default', tint: '#112233' }, doors: [{ connectedRoom: 'a', direction: 'south', doorStyle: 'default' }] },
            c: { doorStyle: { tint: '#445566' } }
        }
    };
    const out = run('check_door_styles(sc)', sc);
    assert.equal(out.length, 3, out.join('\n'));
    for (const id of ['lodgee', 'nope', 'typo']) assert.ok(out.some(s => s.includes(`"${id}"`)), id);
    assert.ok(!out.some(s => s.includes('"default"')));
});

test('a scenario with no doorStyle, or only default, has no warnings', { skip }, () => {
    assert.deepEqual(run('check_door_styles(sc)', { rooms: { a: {} } }), []);
    assert.deepEqual(run('check_door_styles(sc)', { doorStyle: 'default', rooms: { a: { doorStyle: { style: 'default', tint: '#aabbcc' } } } }), []);
});
