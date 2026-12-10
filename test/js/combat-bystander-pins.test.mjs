// A punched bystander (an NPC with no behavior.hostile block, as in every ca* episode) keeps today's numbers
// under story, standard and hard: damage 10, chase speed 145, bystander flag set, default HP and cooldown.
// Later slices extend this file with each NPC-side rule they add (poise, guard, tokens, committed swing).
// Run with: bin/test-js test/js/combat-bystander-pins.test.mjs
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const js = join(dirname(fileURLToPath(import.meta.url)), '../../public/break_escape/js');
const dataUrl = (src) => 'data:text/javascript;base64,' + Buffer.from(src).toString('base64');
const read = (rel) => readFileSync(join(js, rel), 'utf8');
const hc = await import(dataUrl(read('systems/hostile-config.js')));
const { COMBAT_CONFIG } = await import(dataUrl(read('config/combat-config.js')));
const { resolveChaseRange } = await import(dataUrl(read('systems/npc-chase-leash.js')));
const { evaluateGlobalCondition } = await import(dataUrl(read('utils/global-condition.js')));

const caShaped = { rooms: { office: { npcs: [{ id: 'clerk', behavior: { facePlayer: true } }, { id: 'boss' }] } } };

for (const preset of ['story', 'standard', 'hard']) {
  test(`bystander under ${preset}: damage 10, speed 145, flagged, defaults`, () => {
    assert.equal(hc.scenarioAuthorsHostiles(caShaped), false);
    const scale = COMBAT_CONFIG.fightDifficulty[preset].damage;
    const behavior = caShaped.rooms.office.npcs[0].behavior;
    const parsed = hc.parseHostileConfig(behavior, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
    const stats = hc.configuredHostileStats('clerk', undefined, { behaviorHostile: parsed, globals: {}, evaluateGlobalCondition, damageScale: scale });
    const state = hc.createHostileState('clerk', stats, { combatConfig: COMBAT_CONFIG });
    assert.equal(parsed.authored, false);
    assert.equal(parsed.chaseSpeed, 145);
    assert.equal(state.attackDamage, 10);
    assert.equal(state.maxHP, 100);
    assert.equal(state.attackCooldown, 2000);
    assert.equal(state.bystander, true);
    assert.equal(parsed.poise, undefined);
  });
}

test('an NPC with a hostile block is not a bystander', () => {
  const parsed = hc.parseHostileConfig({ hostile: { chaseSpeed: 100 } }, { combatConfig: COMBAT_CONFIG, resolveChaseRange });
  const stats = hc.configuredHostileStats('g', undefined, { behaviorHostile: parsed, globals: {}, evaluateGlobalCondition });
  assert.equal(stats.bystander, false);
});

test('a scenario with a hostile block anywhere resolves to standard, none to story', () => {
  assert.equal(hc.resolveFightDifficulty({ authorsHostiles: hc.scenarioAuthorsHostiles(caShaped) }), 'story');
  const withGuard = { rooms: { a: { npcs: [{ behavior: { hostile: {} } }] } } };
  assert.equal(hc.resolveFightDifficulty({ authorsHostiles: hc.scenarioAuthorsHostiles(withGuard) }), 'standard');
});
