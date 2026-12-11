// Combat slice 7 (B2): scenarios/test_boss_phases is the stage for gate P0 and the plan's wiring checks. Its data
// carries every engine key the Dagon tiers use, so a probe can prove the engine on it before eh_lodge.
// Run with: bin/test-js test/js/test-boss-phases-scenario.test.mjs
import { plainRubyEnv } from './helpers/plain-ruby-env.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const root = join(dirname(fileURLToPath(import.meta.url)), '../..');
const r = spawnSync('/usr/bin/ruby', ['-rerb', '-e', 'srand(1); puts ERB.new(STDIN.read).result(binding)'],
  { input: readFileSync(join(root, 'scenarios/test_boss_phases/scenario.json.erb'), 'utf8'), encoding: 'utf8', env: plainRubyEnv() });
assert.equal(r.status, 0, r.stderr);
const sc = JSON.parse(r.stdout);
const mission = JSON.parse(readFileSync(join(root, 'scenarios/test_boss_phases/mission.json'), 'utf8'));
const H = await import(pathToFileURL(join(root, 'public/break_escape/js/systems/hostile-phases.js')).href);
const npcs = Object.values(sc.rooms).flatMap((room) => room.npcs || []);
const byId = (id) => npcs.find((n) => n.id === id);
const boss = byId('test_boss');
const add = byId('test_boss_add');

test('mission row and shape: one stage, an annex, a calm bystander', () => {
  assert.equal(mission.collection, 'testing');
  assert.deepEqual(Object.keys(sc.rooms).sort(), ['annex', 'arena']);
  assert.ok(byId('test_boss_bystander') && !byId('test_boss_bystander').behavior?.hostile);
});

test('the boss: guarded, boss bar, kept damage with its line, two falling phases, a ring and a story entry', () => {
  const h = boss.behavior.hostile;
  assert.equal(h.fightStyle, 'guarded');
  assert.equal(h.maxHP, 120);
  assert.equal(h.bossBar, 'Test Boss');
  assert.equal(h.keepDamageOnRespawn, true);
  assert.ok(h.keptDamageLine.length > 0 && h.keptDamageLine.length <= 120);
  assert.deepEqual(h.phases.map((p) => p.atHPFraction), [0.66, 0.33]);
  assert.equal(h.areaAttack.radius, 2);
  assert.equal(h.areaAttack.cooldownMs, 7000);
  assert.ok(h.byDifficulty.story);
  assert.equal(boss.globalVarOnKO, 'test_boss_down');
});

test('the resolver reads the phases: ring cadence, enrage tint, and a story entry that stays final over phase 3', () => {
  const base = boss.behavior.hostile;
  const p3 = H.resolveWorkingHostile(base, { phase: 3, dial: 'standard' });
  assert.equal(p3.tint, '#7fd03a');
  assert.equal(p3.areaAttack.cooldownMs, 6000);
  assert.equal(p3.areaAttack.damage, 12);
  const story = H.resolveWorkingHostile(base, { phase: 3, dial: 'story' });
  assert.equal(story.fightStyle, 'brawler');
  assert.equal(story.areaAttack.cooldownMs, 9000, 'story is final over the phase');
  assert.equal(story.areaAttack.damage, 6);
  assert.equal(story.windupScale, 1);
  for (const phase of [1, 2, 3]) for (const dial of ['story', 'standard', 'hard']) {
    assert.ok(H.resolveWorkingHostile(base, { phase, dial }).areaAttack.cooldownMs >= 6000, `${phase}/${dial} at or above the ring floor`);
  }
});

test('the add: hidden, hostile from the start, at least 4 tiles from the boss, revealed only by the phase-2 trigger', () => {
  assert.equal(add.behavior.initiallyHidden, true);
  assert.equal(add.behavior.hostile.startHostile, true);
  const d = Math.hypot(add.position.x - boss.position.x, add.position.y - boss.position.y);
  assert.ok(d >= 4, `distance ${d}`);
  const revealers = sc.triggers.filter((t) => (t.actions || []).some((a) => a.type === 'reveal_hostiles' && a.npcs.includes('test_boss_add')));
  assert.equal(revealers.length, 1);
  assert.equal(revealers[0].on, 'npc_phase:test_boss:2');
  assert.equal(revealers[0].once, true);
});

test('mappings: two once-only barks on the boss, and the add collapses with the boss (setVisible, no once key)', () => {
  assert.deepEqual(boss.eventMappings.map((m) => m.eventPattern), ['npc_phase:test_boss:2', 'npc_phase:test_boss:3']);
  assert.ok(boss.eventMappings.every((m) => m.onceOnly === true && typeof m.bark === 'string'));
  assert.equal(add.eventMappings.length, 1);
  const m = add.eventMappings[0];
  assert.equal(m.eventPattern, 'global_variable_changed:test_boss_down');
  assert.equal(m.condition, 'data.value === true');
  assert.equal(m.setVisible, false);
  assert.ok(!('onceOnly' in m) && !('once' in m));
});
