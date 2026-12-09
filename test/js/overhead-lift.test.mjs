// overheadLift: one shared lift for talk icons, health bars, influence pips, damage numbers and the
// attack "!" over a sprite taller than 80px (dagon, 128px cell). The 80px cast keeps the exact old offsets.
// Run with: bin/test-js test/js/overhead-lift.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { overheadLift } from '../../public/break_escape/js/utils/constants.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');

test('the 80px and legacy 64px cast get no lift, so y-40 stays exactly y-40', () => {
    assert.equal(overheadLift({ displayHeight: 80 }), 0);
    assert.equal(overheadLift({ displayHeight: 64 }), 0);
    assert.equal(overheadLift({}), 0);
    assert.equal(overheadLift(null), 0);
    assert.equal(-40 - overheadLift({ displayHeight: 80 }), -40);
});

test('a 128px sprite is lifted by half its extra height', () => {
    assert.equal(overheadLift({ displayHeight: 128 }), 24);
    assert.equal(overheadLift({ displayHeight: 148 }), 34);
});

test('every overhead call site uses the helper, with no inline copy of the rule left', () => {
    const js = (p) => readFileSync(join(root, 'public/break_escape/js', p), 'utf8');
    for (const p of ['ui/npc-health-bars.js', 'ui/npc-influence-pips.js', 'systems/attack-telegraph.js',
                     'systems/interactions.js', 'systems/player-combat.js']) {
        const s = js(p);
        assert.match(s, /overheadLift/, p);
        assert.doesNotMatch(s, /displayHeight \|\| 80\) - 80/, `${p} still inlines the rule`);
    }
    assert.equal((js('ui/npc-health-bars.js').match(/overheadLift\(/g) || []).length, 2);
    assert.equal((js('ui/npc-influence-pips.js').match(/overheadLift\(/g) || []).length, 1);
});
