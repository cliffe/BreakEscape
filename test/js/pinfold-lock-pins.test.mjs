// Pinfold Locks: every pin in a pickable key lock needs a real lift. A key pin and its driver add up to 75, and
// a pin's top meets the shear line at rest when the key pin is 70 long, so there is nothing to push up
// and a timed hold can never set it. The engine's own random locks stop at 62.5 (pin-management.js).
// Failure messages name the lock and the pin's position only, never the pin's length.
// Run with: node test/js/pinfold-lock-pins.test.mjs

import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { execFileSync } from 'node:child_process';
import test from 'node:test';
import assert from 'node:assert/strict';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const LONGEST = 62.5;
const SHORTEST = 25;
const isPickable = (node) => node.lockType === 'key' && Array.isArray(node.keyPins) && node.pickable !== false;

// The [lock, pin position] pairs that fall outside the engine's own range. A lock with pickable: false only
// opens with its key, so its pins are never lifted by hand and it is left out.
function badPins(node, name = 'scenario', found = []) {
    if (!node || typeof node !== 'object') return found;
    if (Array.isArray(node)) {
        node.forEach((v, i) => badPins(v, `${name}[${i}]`, found));
        return found;
    }
    const label = node.id || name;
    if (isPickable(node)) {
        node.keyPins.forEach((length, i) => {
            if (!(length >= SHORTEST && length <= LONGEST)) found.push(`${label} pin ${i + 1}`);
        });
    }
    for (const [key, value] of Object.entries(node)) badPins(value, node.id ? `${node.id}.${key}` : key, found);
    return found;
}

const countLocks = (node) => !node || typeof node !== 'object' ? 0
    : (isPickable(node) ? 1 : 0)
        + Object.values(node).reduce((sum, v) => sum + countLocks(v), 0);

test('the range matches the engine\'s own random locks', () => {
    const src = readFileSync(join(root, 'public/break_escape/js/minigames/lockpicking/pin-management.js'), 'utf8');
    assert.match(src, /keyPinLength = 25 \+ Math\.random\(\) \* 37\.5;/, 'the engine range moved: update LONGEST and SHORTEST');
});

test('the check catches a pin that starts on the shear line', () => {
    const lock = (keyPins) => ({ rooms: { a: { id: 'door', lockType: 'key', keyPins } } });
    assert.deepEqual(badPins(lock([40, 70, 30])), ['door pin 2']);
    assert.deepEqual(badPins(lock([40, 60, 30])), []);
    const keyOnly = lock([40, 70, 30]);
    keyOnly.rooms.a.pickable = false;
    assert.deepEqual(badPins(keyOnly), []);
});

test('no Pinfold lock has a pin that needs no lift', () => {
    const out = execFileSync('ruby', ['-e', 'require "./scripts/validate_scenario.rb"; puts render_erb_to_json(ARGV[0]).to_json',
        'scenarios/lockpick_gauntlet/scenario.json.erb'], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
    const scenario = JSON.parse(out.split('\n').filter(l => l.startsWith('{')).pop());
    assert.ok(countLocks(scenario) >= 4, 'found too few pickable key locks: has the scenario changed shape?');
    assert.deepEqual(badPins(scenario), []);
});
