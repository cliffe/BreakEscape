// hostile.blockChip: an opt-in cap on what a blocked hit lets through, and the strain it adds.
// No field: byte-identical to the old blockedDamage(damage, scale) and the full raw hit for strain.
// Run with: bin/test-js test/js/npc-block-chip.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const { blockedHit, blockedDamage } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/fight-styles.js')).href);
const { strainGain } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/parry.js')).href);

test('no blockChip: same chip and same strain input as before, for every damage', () => {
    for (const dmg of [1, 4, 10, 22, 36, 42, 80]) {
        for (const chip of [undefined, null, 0, -3, 'x']) {
            assert.deepEqual(blockedHit(dmg, 0.2, chip), { through: blockedDamage(dmg, 0.2), strainRaw: dmg });
        }
    }
    assert.equal(blockedHit(22, 0.2).through, 4, 'the old value: 20% of 22 is 4');
});

test('blockChip caps the chip and the strain reads the hit that would chip exactly the cap', () => {
    const r = blockedHit(42, 0.2, 5);
    assert.equal(r.through, 5, 'uncapped would be 8');
    assert.equal(r.strainRaw, 25, '5 / 0.2');
    const cfg = { strainPerBlock: 10, strainDamageShare: 0.5 };
    assert.ok(strainGain(r.strainRaw, cfg) < strainGain(42, cfg), 'less strain than the full hit');
});

test('blockChip never raises damage: a hit already under the cap is untouched', () => {
    assert.deepEqual(blockedHit(22, 0.2, 10), { through: 4, strainRaw: 22 });
    assert.deepEqual(blockedHit(22, 0.2, 4), { through: 4, strainRaw: 22 });
});

test('a zero scale (no chip at all) with a chip stays zero-safe', () => {
    assert.deepEqual(blockedHit(30, 0, 5), blockedHit(30, 0));
});

test('the parsed hostile block keeps blockChip only when it is a positive number (the live path reads it from there)', async () => {
    const { parseHostileConfig } = await import(pathToFileURL(join(here, '../../public/break_escape/js/systems/hostile-config.js')).href);
    const deps = { combatConfig: { npc: { chaseRange: 300, attackRange: 50 }, player: {} }, resolveChaseRange: (v, d) => v ?? d };
    assert.equal(parseHostileConfig({ hostile: { attackDamage: 50, blockChip: 3 } }, deps).blockChip, 3);
    assert.equal(parseHostileConfig({ hostile: { attackDamage: 50 } }, deps).blockChip, undefined);
    assert.equal(parseHostileConfig({ hostile: { blockChip: -1 } }, deps).blockChip, undefined);
    assert.equal(parseHostileConfig({ hostile: { blockChip: 'x' } }, deps).blockChip, undefined);
});

test('wiring: the landing in npc-combat.js takes a blocked hit through blockedHit and the NPC blockChip', async () => {
    const { readFileSync } = await import('node:fs');
    const src = readFileSync(join(here, '../../public/break_escape/js/systems/npc-combat.js'), 'utf8');
    const at = src.indexOf('if (blocked) {');
    assert.ok(at > 0, 'the blocked branch of the landing exists');
    const branch = src.slice(at, at + 700);
    assert.match(branch, /blockedHit\(damageToDeal, COMBAT_CONFIG\.block\.damageScale, this\.hostileConfigFor\(npcId\)\?\.blockChip\)/);
    assert.match(branch, /playerHealth\.damage\(through,/, 'the player takes the capped chip');
    assert.match(branch, /addStrain\?\.\(strainRaw\)/, 'strain reads the capped hit');
    assert.doesNotMatch(branch, /blockedDamage\(/, 'no old uncapped chip in the blocked branch');
    assert.doesNotMatch(branch, /addStrain\?\.\(damageToDeal\)/, 'no raw-damage strain');
});
