// scripts/validate_scenario.rb check_common_issues: the "nonCombatant" NPC flag. A non-combatant that
// also starts hostile is an ERROR; a non-Boolean value is an ERROR; koImmune beside it is a WARNING
// (redundant). The giveRequires npcKo and koDrop errors are in validator-npc-give-requires.test.mjs.
import test from 'node:test';
import assert from 'node:assert/strict';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { rubySync } from './helpers/ruby-preload.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const skip = rubySync(['--version']).status !== 0 && 'ruby not found';

function check(scenario) {
    const script = `require ${JSON.stringify(join(root, 'scripts/validate_scenario.rb'))}
      puts JSON.generate(check_common_issues(JSON.parse(STDIN.read)))`;
    const r = rubySync(['-e', script], { input: JSON.stringify(scenario), encoding: 'utf8', env: { ...process.env, LANG: 'C.UTF-8' } });
    assert.equal(r.status, 0, r.stderr);
    return JSON.parse(r.stdout.trim().split('\n').pop());
}
const scenarioWith = (npc) => ({
    scenario_brief: 'x', startRoom: 'ward',
    rooms: { ward: { type: 'room_office', connections: {}, objects: [], npcs: [{ id: 'patient', displayName: 'Patient', npcType: 'person', ...npc }] } }
});
const has = (list, mark, frag) => list.some(s => s.startsWith(mark) && s.includes(frag));

test('a plain nonCombatant NPC raises no nonCombatant issue', { skip }, () => {
    assert.ok(!check(scenarioWith({ nonCombatant: true })).some(s => s.includes('nonCombatant')));
});

test('nonCombatant with behavior.hostile is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, behavior: { hostile: true } }));
    assert.ok(has(out, '❌', 'nonCombatant: true and behavior.hostile'), out.join('\n'));
});

test('nonCombatant with a hostile config object is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, behavior: { hostile: { maxHP: 20 } } }));
    assert.ok(has(out, '❌', 'nonCombatant: true and behavior.hostile'), out.join('\n'));
});

test('nonCombatant beside koImmune is a WARNING (redundant)', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, koImmune: true }));
    assert.ok(has(out, '⚠️', 'koImmune is redundant'), out.join('\n'));
    assert.ok(!has(out, '❌', 'nonCombatant'));
});

test('a non-Boolean nonCombatant is an ERROR', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: 'true' }));
    assert.ok(has(out, '❌', 'nonCombatant must be true or false'), out.join('\n'));
});

test('nonCombatant with globalVarOnKO warns that it never fires', { skip }, () => {
    const out = check(scenarioWith({ nonCombatant: true, globalVarOnKO: 'patient_ko' }));
    assert.ok(has(out, '⚠️', 'never fires'), out.join('\n'));
});
