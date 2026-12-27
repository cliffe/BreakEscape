// A punch thrown at air with a hostile in sight but out of reach says "Too far away", not more
// than once every few seconds. The real player-combat.js cueTooFar runs.
// Run with: node test/js/punch-too-far.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { engineModuleUrl, STUB_KNOCKBACK, STUB_OVERHEAD } from './helpers/engine-module-url.mjs';

globalThis.window = {};
const { PlayerCombat } = await import(engineModuleUrl('systems/player-combat.js', { stubs: { 'utils/constants.js': STUB_OVERHEAD, 'utils/knockback.js': STUB_KNOCKBACK } }));

const shown = [];
window.damageNumbers = { show: (...a) => shown.push(a) };
window.player = { x: 0, y: 0 };
const cue = (foe, { hit = false, combat = {} } = {}) => {
    combat.swingHasTarget = () => hit;
    combat.nearestHostile = (range) => (foe && Math.hypot(foe.x, foe.y) <= range ? foe : null);
    PlayerCombat.prototype.cueTooFar.call(combat);
    return combat;
};

test('a hostile beyond the punch gets the cue at the player, once within the gap', () => {
    shown.length = 0;
    const combat = cue({ x: 150, y: 0 });
    assert.equal(PlayerCombat.prototype.cueTooFar.call(combat), false, 'within the gap: quiet, so the facing cue may speak');
    assert.deepEqual(shown, [[0, -40, 'Too far away', 'blocked']]);
    combat.tooFarAt -= 5000;
    cue({ x: 150, y: 0 }, { combat });
    assert.equal(shown.length, 2);
});

test('no cue with something in the swing, no hostile near, or a hostile within the punch length', () => {
    shown.length = 0;
    cue({ x: 150, y: 0 }, { hit: true });
    cue(null);
    cue({ x: 900, y: 0 });
    cue({ x: 20, y: 0 });
    assert.equal(shown.length, 0);
});

test('attack() cues only a fresh throw', () => {
    const src = readFileSync(new URL('../../public/break_escape/js/systems/player-combat.js', import.meta.url), 'utf8');
    assert.match(src, /if \(thrown && !queued && !this\.cueTooFar\(\)\) this\.cueFacingAway\(\);/);
});
