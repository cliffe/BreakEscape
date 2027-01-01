// The boss fight tip's placing (ui/fight-tip.js) and the "Tap Punch" hint going after a punch.
// Run with: node test/js/fight-tip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { placeFightTip, FIGHT_TIP_MS, FIGHT_TIP_SEE_THROUGH } = await import(join(js, 'ui/fight-tip.js'));
const { peekCombatHint } = await import(join(js, 'systems/combat-input.js'));

const desktop = { viewport: { width: 1280, height: 800 }, phone: false, size: { width: 300, height: 50 },
    itemBar: { left: 400, top: 720, right: 880, bottom: 800 }, bossBar: { left: 440, top: 40, right: 840, bottom: 70 } };
const phone = { ...desktop, viewport: { width: 390, height: 844 }, phone: true, size: { width: 250, height: 60 },
    itemBar: { left: 0, top: 760, right: 390, bottom: 844 }, bossBar: { left: 65, top: 50, right: 325, bottom: 80 } };

test('6 seconds, see-through at 0.75', () => {
    assert.equal(FIGHT_TIP_MS, 6000);
    assert.equal(FIGHT_TIP_SEE_THROUGH, 0.75);
});

test('desktop: centred just above the item tray; phone: directly under the boss bar', () => {
    assert.deepEqual(placeFightTip(desktop), { left: 490, top: 662, seeThrough: false });
    assert.deepEqual(placeFightTip(phone), { left: 70, top: 84, seeThrough: false });
});

test('never over the fight when there is another spot; see-through when there is none', () => {
    const low = { left: 500, top: 600, right: 700, bottom: 700 };
    assert.deepEqual(placeFightTip({ ...desktop, covered: [low] }), { left: 490, top: 74, seeThrough: false });
    const all = { left: 0, top: 0, right: 1280, bottom: 800 };
    assert.deepEqual(placeFightTip({ ...desktop, covered: [all] }), { left: 490, top: 662, seeThrough: true });
});

test('the "Tap Punch" hint is not owed once the player has punched', () => {
    const deps = { scenario: {}, touch: true, tutorial: { hasDeclinedTutorial: () => true, hasCompletedTutorial: () => false } };
    globalThis.window = {};
    assert.match(peekCombatHint(deps), /Tap Punch/);
    window.playerHasPunched = true;
    assert.equal(peekCombatHint(deps), null);
    delete globalThis.window;
    assert.match(readFileSync(join(js, 'systems/player-combat.js'), 'utf8'), /window\.notePlayerPunched\?\.\(\)/);
});
