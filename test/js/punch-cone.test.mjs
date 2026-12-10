// 7.1h (m07): the punch cone missed an attacker a little off the facing axis
// (±30°). Widened to ±40° (combat-config.js player.punchConeHalfAngle); the
// debug overlay draws the same cone.
// Run with: node --test test/js/punch-cone.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD, STUB_NPC_SPRITES } from './helpers/engine-module-url.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const js = join(here, '../../public/break_escape/js');

globalThis.window = {};
const { PlayerCombat, punchConeHalfAngle } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));
const configUrl = engineModuleUrl('config/combat-config.js');
const { COMBAT_CONFIG } = await import(configUrl);

const cone = PlayerCombat.prototype.isInCone;
// A target 30 px away at `deg` degrees off the facing direction 'right'
const at = (deg) => [Math.cos(deg * Math.PI / 180) * 30, Math.sin(deg * Math.PI / 180) * 30];

test('the cone is ±40° by default', () => {
    assert.equal(COMBAT_CONFIG.player.punchConeHalfAngle, 40);
    assert.equal(punchConeHalfAngle(), 40);
});

test('a target 35-40° off-axis is now hit; one at 45° still misses', () => {
    for (const deg of [0, 20, 35, 39, -39]) {
        assert.equal(cone(0, 0, ...at(deg), 'right', 32), true, `${deg}° should hit`);
    }
    for (const deg of [45, -45, 90, 180]) {
        assert.equal(cone(0, 0, ...at(deg), 'right', 32), false, `${deg}° should miss`);
    }
});

test('range still applies', () => {
    assert.equal(cone(0, 0, 40, 0, 'right', 32), false);
});

test('the debug overlay draws the same cone', () => {
    const combat = readFileSync(join(js, 'systems/player-combat.js'), 'utf8');
    assert.doesNotMatch(combat, /diff <= 30\b/);
    assert.match(combat, /const halfAngle = punchConeHalfAngle\(\)/);
});
