// An explicit attackDamage 0 in behavior.hostile means no damage (it used to fall back to the default 10
// through `value || default` and `v > 0` checks). Absent, negative or non-numeric still means the default.
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import test from 'node:test';
import assert from 'node:assert/strict';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const { parseHostileConfig, configuredHostileStats, createHostileState } = await import(
    'data:text/javascript;base64,' + Buffer.from(readFileSync(join(js, 'systems/hostile-config.js'), 'utf8')).toString('base64'));
const deps = { combatConfig: { npc: { defaultPunchDamage: 10, defaultMaxHP: 100, defaultPunchRange: 32, defaultAttackCooldown: 2000 } }, resolveChaseRange: (c, f) => c || f };
const parse = (hostile) => parseHostileConfig({ hostile }, deps);
const stats = (hostile, scale = 1) => configuredHostileStats('x', undefined, {
    behaviorHostile: parse(hostile), globals: {}, evaluateGlobalCondition: () => false, damageScale: scale });

test('attackDamage 0 is parsed as 0, not the default', () => {
    assert.equal(parse({ attackDamage: 0 }).attackDamage, 0);
    assert.equal(parse({ attackDamage: 7 }).attackDamage, 7);
    assert.equal(parse({}).attackDamage, 10);
    assert.equal(parse({ attackDamage: -3 }).attackDamage, 10);
    assert.equal(parse({ attackDamage: '0' }).attackDamage, 10);
});

test('configured stats carry an explicit 0, and the difficulty scale never lifts it to 1', () => {
    assert.equal(stats({ attackDamage: 0 }).attackDamage, 0);
    assert.equal(stats({ attackDamage: 0 }, 2).attackDamage, 0);
    assert.equal(stats({ attackDamage: 0 }, 0.5).attackDamage, 0);
    assert.equal(stats({ attackDamage: 10 }, 0.5).attackDamage, 5);
});

test('state built from a 0 has 0 damage; no number gives the default punch', () => {
    assert.equal(createHostileState('x', { attackDamage: 0 }, deps).attackDamage, 0);
    assert.equal(createHostileState('x', {}, deps).attackDamage, 10);
    assert.equal(createHostileState('x', undefined, deps).attackDamage, 10);
});

test('other stats still need a positive number (maxHP 0 stays out)', () => {
    assert.equal('maxHP' in stats({ maxHP: 0 }), false);
    assert.equal(stats({ maxHP: 40 }).maxHP, 40);
});
